// Run with `npm test` (Node's built-in test runner; no extra dependencies).
import assert from "node:assert/strict";
import { beforeEach, describe, it, mock } from "node:test";

import { lastMessageId, mergeMessages } from "../src/features/chat/messageList.ts";
import { StompClient, encodeFrame, parseFrames, type WebSocketLike } from "../src/features/chat/stompClient.ts";

class FakeSocket implements WebSocketLike {
    readyState = 0;
    sent: string[] = [];
    onopen: ((event: unknown) => void) | null = null;
    onmessage: ((event: { data: unknown }) => void) | null = null;
    onclose: ((event: unknown) => void) | null = null;
    onerror: ((event: unknown) => void) | null = null;
    send(data: string) { this.sent.push(data); }
    close() { this.readyState = 3; }
    open() { this.readyState = 1; this.onopen?.({}); }
    receive(frame: string) { this.onmessage?.({ data: frame }); }
    drop() { this.readyState = 3; this.onclose?.({}); }
    frames() { return this.sent.flatMap(parseFrames); }
}

const message = (id: number, createdAt: string) => ({
    id, conversationId: 1, senderId: 1, content: `m${id}`, createdAt,
});

describe("STOMP frames", () => {
    it("encodes and parses a frame with escaped headers", () => {
        const encoded = encodeFrame("SEND", { destination: "/a:b", note: "line\nbreak" }, '{"x":1}');
        assert.ok(encoded.endsWith("\u0000"));
        assert.deepEqual(parseFrames(encoded), [
            { command: "SEND", headers: { destination: "/a:b", note: "line\nbreak" }, body: '{"x":1}' },
        ]);
    });

    it("parses several frames, skips heart-beats and keeps the first repeated header", () => {
        const data = "\n" + "MESSAGE\nsubscription:sub-0\nsubscription:other\n\nhello\u0000" + "\n\n" + "CONNECTED\nversion:1.2\n\n\u0000";
        const frames = parseFrames(data);
        assert.equal(frames.length, 2);
        assert.equal(frames[0].headers.subscription, "sub-0");
        assert.equal(frames[0].body, "hello");
        assert.equal(frames[1].command, "CONNECTED");
    });

    it("handles CRLF line endings", () => {
        const [frame] = parseFrames("ERROR\r\nmessage:Denied\r\n\r\ndetails\u0000");
        assert.equal(frame.headers.message, "Denied");
        assert.equal(frame.body, "details");
    });
});

describe("StompClient", () => {
    let sockets: FakeSocket[];
    let states: string[];
    let errors: string[];
    let connectedCount: number;
    let token: string | null;

    const createClient = () =>
        new StompClient({
            url: "ws://localhost:8080/ws",
            getToken: () => token,
            onStateChange: (s) => states.push(s),
            onError: (m) => errors.push(m),
            onConnected: () => connectedCount++,
            reconnectDelaysMs: [100, 500],
            webSocketFactory: () => {
                const socket = new FakeSocket();
                sockets.push(socket);
                return socket;
            },
        });

    beforeEach(() => {
        sockets = [];
        states = [];
        errors = [];
        connectedCount = 0;
        token = "jwt-1";
        mock.timers.reset();
    });

    it("sends the JWT in CONNECT and subscribes once connected", () => {
        const client = createClient();
        client.subscribe("/topic/conversations/5", () => {});
        client.activate();
        sockets[0].open();

        const connect = sockets[0].frames()[0];
        assert.equal(connect.command, "CONNECT");
        assert.equal(connect.headers.Authorization, "Bearer jwt-1");
        assert.equal(connect.headers.host, "localhost:8080");
        assert.equal(sockets[0].frames().length, 1, "no SUBSCRIBE before CONNECTED");

        sockets[0].receive("CONNECTED\nversion:1.2\n\n\u0000");
        const subscribe = sockets[0].frames()[1];
        assert.equal(subscribe.command, "SUBSCRIBE");
        assert.equal(subscribe.headers.destination, "/topic/conversations/5");
        assert.deepEqual(states, ["connecting", "connected"]);
        assert.equal(connectedCount, 1);
    });

    it("delivers MESSAGE frames to the matching subscription only", () => {
        const client = createClient();
        const first: string[] = [];
        const second: string[] = [];
        client.subscribe("/topic/conversations/5", (body) => first.push(body));
        client.subscribe("/topic/conversations/6", (body) => second.push(body));
        client.activate();
        sockets[0].open();
        sockets[0].receive("CONNECTED\n\n\u0000");

        sockets[0].receive("MESSAGE\nsubscription:sub-0\ndestination:/topic/conversations/5\n\n{\"id\":1}\u0000");
        assert.deepEqual(first, ['{"id":1}']);
        assert.deepEqual(second, []);
    });

    it("reconnects with backoff after a drop, with a fresh token, and re-subscribes", () => {
        mock.timers.enable({ apis: ["setTimeout"] });
        const client = createClient();
        client.subscribe("/topic/conversations/5", () => {});
        client.activate();
        sockets[0].open();
        sockets[0].receive("CONNECTED\n\n\u0000");

        sockets[0].drop();
        assert.equal(client.connectionState, "disconnected");
        mock.timers.tick(99);
        assert.equal(sockets.length, 1, "waits for the first delay");
        token = "jwt-2";
        mock.timers.tick(1);
        assert.equal(sockets.length, 2);

        sockets[1].open();
        assert.equal(sockets[1].frames()[0].headers.Authorization, "Bearer jwt-2");
        sockets[1].receive("CONNECTED\n\n\u0000");
        assert.equal(sockets[1].frames()[1].command, "SUBSCRIBE");
        assert.equal(connectedCount, 2, "onConnected runs again so missed messages can be fetched");
    });

    it("grows the delay while the server stays unreachable", () => {
        mock.timers.enable({ apis: ["setTimeout"] });
        const client = createClient();
        client.activate();
        sockets[0].drop();
        mock.timers.tick(100);
        sockets[1].drop();
        mock.timers.tick(499);
        assert.equal(sockets.length, 2);
        mock.timers.tick(1);
        assert.equal(sockets.length, 3);
        sockets[2].drop();
        mock.timers.tick(500);
        assert.equal(sockets.length, 4, "the last delay repeats");
    });

    it("stops and reports the reason when the server sends ERROR", () => {
        mock.timers.enable({ apis: ["setTimeout"] });
        const client = createClient();
        client.activate();
        sockets[0].open();
        sockets[0].receive("ERROR\nmessage:Invalid or expired token\n\n\u0000");

        assert.deepEqual(errors, ["Invalid or expired token"]);
        assert.equal(client.connectionState, "disconnected");
        mock.timers.tick(10_000);
        assert.equal(sockets.length, 1, "does not retry a refused connection");
    });

    it("does not connect without a token", () => {
        token = null;
        createClient().activate();
        assert.equal(sockets.length, 0);
        assert.equal(errors.length, 1);
    });

    it("deactivate disconnects and cancels a pending reconnect", () => {
        mock.timers.enable({ apis: ["setTimeout"] });
        const client = createClient();
        client.activate();
        sockets[0].open();
        sockets[0].receive("CONNECTED\n\n\u0000");
        client.deactivate();
        assert.equal(sockets[0].frames().at(-1)?.command, "DISCONNECT");

        const again = createClient();
        again.activate();
        sockets[1].drop();
        again.deactivate();
        mock.timers.tick(10_000);
        assert.equal(sockets.length, 2);
    });

    it("never sends SEND frames (messages go through the REST API)", () => {
        const client = createClient();
        client.subscribe("/topic/conversations/5", () => {});
        client.activate();
        sockets[0].open();
        sockets[0].receive("CONNECTED\n\n\u0000");
        assert.ok(sockets[0].frames().every((f) => f.command !== "SEND"));
    });
});

describe("mergeMessages", () => {
    it("adds new messages in chronological order without duplicates", () => {
        const existing = [message(1, "2026-11-29T10:00:00Z"), message(3, "2026-11-29T10:02:00Z")];
        const merged = mergeMessages(existing, [message(3, "2026-11-29T10:02:00Z"), message(2, "2026-11-29T10:01:00Z")]);
        assert.deepEqual(merged.map((m) => m.id), [1, 2, 3]);
    });

    it("orders messages with the same timestamp by id", () => {
        const at = "2026-11-29T10:00:00Z";
        assert.deepEqual(mergeMessages([message(5, at)], [message(4, at)]).map((m) => m.id), [4, 5]);
    });

    it("returns the same array when nothing is new, so React skips a render", () => {
        const existing = [message(1, "2026-11-29T10:00:00Z")];
        assert.equal(mergeMessages(existing, [message(1, "2026-11-29T10:00:00Z")]), existing);
        assert.equal(mergeMessages(existing, []), existing);
    });

    it("lastMessageId returns the highest id", () => {
        assert.equal(lastMessageId([]), undefined);
        assert.equal(lastMessageId([message(7, "2026-11-29T10:00:00Z"), message(3, "2026-11-29T11:00:00Z")]), 7);
    });
});
