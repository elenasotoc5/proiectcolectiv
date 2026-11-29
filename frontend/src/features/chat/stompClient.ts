/**
 * Minimal STOMP 1.2 client over the browser WebSocket, enough for the chat: connect with the
 * JWT, subscribe to topics, receive MESSAGE frames and reconnect after network drops.
 * Messages are sent through the REST API, so this client never sends SEND frames.
 *
 * Kept free of React and path aliases so `node --test` can run its tests directly.
 */

export interface StompFrame {
    command: string;
    headers: Record<string, string>;
    body: string;
}

export type ConnectionState = "connecting" | "connected" | "disconnected";

/** The parts of the browser WebSocket the client uses, so tests can pass a fake. */
export interface WebSocketLike {
    readonly readyState: number;
    onopen: ((event: unknown) => void) | null;
    onmessage: ((event: { data: unknown }) => void) | null;
    onclose: ((event: unknown) => void) | null;
    onerror: ((event: unknown) => void) | null;
    send(data: string): void;
    close(): void;
}

const WS_OPEN = 1;
const NULL = "\u0000";

function escapeHeader(value: string): string {
    return value.replace(/\\/g, "\\\\").replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/:/g, "\\c");
}

function unescapeHeader(value: string): string {
    return value.replace(/\\(.)/g, (_, c: string) =>
        c === "n" ? "\n" : c === "r" ? "\r" : c === "c" ? ":" : c === "\\" ? "\\" : c,
    );
}

export function encodeFrame(command: string, headers: Record<string, string> = {}, body = ""): string {
    const lines = Object.entries(headers).map(([key, value]) => `${escapeHeader(key)}:${escapeHeader(value)}`);
    return `${command}\n${lines.join("\n")}\n\n${body}${NULL}`;
}

/** Parses the frames in one WebSocket message. Heart-beats (bare newlines) are skipped. */
export function parseFrames(data: string): StompFrame[] {
    const frames: StompFrame[] = [];
    for (const chunk of data.split(NULL)) {
        const raw = chunk.replace(/^[\r\n]+/, "");
        if (!raw) continue;
        const separator = raw.search(/\r?\n\r?\n/);
        const head = separator === -1 ? raw : raw.slice(0, separator);
        const body = separator === -1 ? "" : raw.slice(separator).replace(/^\r?\n\r?\n/, "");
        const [command, ...headerLines] = head.split(/\r?\n/);
        const headers: Record<string, string> = {};
        for (const line of headerLines) {
            const colon = line.indexOf(":");
            if (colon <= 0) continue;
            const key = unescapeHeader(line.slice(0, colon));
            // STOMP 1.2: when a header is repeated, the first value wins.
            if (!(key in headers)) headers[key] = unescapeHeader(line.slice(colon + 1));
        }
        frames.push({ command, headers, body });
    }
    return frames;
}

export interface StompClientOptions {
    url: string;
    /** Read on every (re)connect, so a refreshed token is picked up. */
    getToken: () => string | null;
    onStateChange?: (state: ConnectionState) => void;
    /** Called after every successful CONNECT, including reconnects. */
    onConnected?: () => void;
    /** The server refused the connection or a subscription; the client stops reconnecting. */
    onError?: (message: string) => void;
    /** Delays between reconnect attempts; the last one repeats. */
    reconnectDelaysMs?: number[];
    webSocketFactory?: (url: string) => WebSocketLike;
}

type MessageHandler = (body: string, frame: StompFrame) => void;

export class StompClient {
    private socket: WebSocketLike | null = null;
    private state: ConnectionState = "disconnected";
    private active = false;
    private attempt = 0;
    private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    private nextSubscriptionId = 0;
    private readonly subscriptions = new Map<string, { destination: string; handler: MessageHandler }>();
    private readonly options: StompClientOptions;

    constructor(options: StompClientOptions) {
        this.options = options;
    }

    get connectionState(): ConnectionState {
        return this.state;
    }

    activate(): void {
        if (this.active) return;
        this.active = true;
        this.attempt = 0;
        this.open();
    }

    deactivate(): void {
        this.active = false;
        this.clearReconnectTimer();
        const socket = this.socket;
        this.socket = null;
        if (socket) {
            this.detach(socket);
            if (socket.readyState === WS_OPEN) socket.send(encodeFrame("DISCONNECT"));
            socket.close();
        }
        this.setState("disconnected");
    }

    /** Subscribes now if connected, and again after every reconnect. Returns an unsubscribe function. */
    subscribe(destination: string, handler: MessageHandler): () => void {
        const id = `sub-${this.nextSubscriptionId++}`;
        this.subscriptions.set(id, { destination, handler });
        if (this.state === "connected") this.sendSubscribe(id, destination);
        return () => {
            this.subscriptions.delete(id);
            if (this.state === "connected") this.socket?.send(encodeFrame("UNSUBSCRIBE", { id }));
        };
    }

    private open(): void {
        const token = this.options.getToken();
        if (!token) {
            this.stop("You need to be logged in to chat.");
            return;
        }
        this.setState("connecting");
        const factory = this.options.webSocketFactory ?? ((url: string) => new WebSocket(url) as unknown as WebSocketLike);
        const socket = factory(this.options.url);
        this.socket = socket;

        socket.onopen = () => {
            socket.send(
                encodeFrame("CONNECT", {
                    "accept-version": "1.2",
                    host: new URL(this.options.url).host,
                    "heart-beat": "0,0",
                    Authorization: `Bearer ${token}`,
                }),
            );
        };
        socket.onmessage = (event) => {
            if (typeof event.data !== "string") return;
            for (const frame of parseFrames(event.data)) this.handleFrame(frame);
        };
        socket.onerror = () => {
            // A close event always follows; reconnecting is handled there.
        };
        socket.onclose = () => {
            if (this.socket !== socket) return;
            this.socket = null;
            this.setState("disconnected");
            this.scheduleReconnect();
        };
    }

    private handleFrame(frame: StompFrame): void {
        switch (frame.command) {
            case "CONNECTED":
                this.attempt = 0;
                this.setState("connected");
                for (const [id, { destination }] of this.subscriptions) this.sendSubscribe(id, destination);
                this.options.onConnected?.();
                break;
            case "MESSAGE": {
                const subscription = this.subscriptions.get(frame.headers.subscription ?? "");
                subscription?.handler(frame.body, frame);
                break;
            }
            case "ERROR":
                this.stop(frame.headers.message || frame.body || "The chat server refused the connection.");
                break;
        }
    }

    private sendSubscribe(id: string, destination: string): void {
        this.socket?.send(encodeFrame("SUBSCRIBE", { id, destination }));
    }

    /** The server rejected us (bad token, forbidden topic): retrying would fail the same way. */
    private stop(message: string): void {
        this.deactivate();
        this.options.onError?.(message);
    }

    private scheduleReconnect(): void {
        if (!this.active) return;
        const delays = this.options.reconnectDelaysMs ?? [1000, 2000, 5000, 10000];
        const delay = delays[Math.min(this.attempt, delays.length - 1)];
        this.attempt++;
        this.clearReconnectTimer();
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            if (this.active) this.open();
        }, delay);
    }

    private clearReconnectTimer(): void {
        if (this.reconnectTimer !== null) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
    }

    private detach(socket: WebSocketLike): void {
        socket.onopen = socket.onmessage = socket.onclose = socket.onerror = null;
    }

    private setState(state: ConnectionState): void {
        if (this.state === state) return;
        this.state = state;
        this.options.onStateChange?.(state);
    }
}
