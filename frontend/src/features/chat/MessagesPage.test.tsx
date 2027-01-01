import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { clearStoredAuth, setStoredAccessToken, USER_ID_KEY } from "@/lib/auth";
import MessagesPage from "./MessagesPage";
import type { ChatMessage, Conversation } from "./chatApi";
import { encodeFrame } from "./stompClient";

class ChatSocket {
    static current: ChatSocket;
    readyState = 1;
    onopen: (() => void) | null = null;
    onmessage: ((event: { data: string }) => void) | null = null;
    send = vi.fn();
    close = vi.fn();

    constructor() {
        ChatSocket.current = this;
    }

    receive(data: string) {
        this.onmessage?.({ data });
    }
}

const initialMessage: ChatMessage = {
    id: 1,
    conversationId: 7,
    senderId: 5,
    senderName: "Maria Pop",
    content: "Parking is available.",
    createdAt: "2026-02-01T10:00:00Z",
};

const conversation: Conversation = {
    id: 7,
    readOnly: false,
    otherUserId: 5,
    otherUserName: "Maria Pop",
    otherUserAvatarUrl: "https://example.test/maria.jpg",
    createdAt: "2026-02-01T09:00:00Z",
};

function signIn(token: string) {
    setStoredAccessToken(token);
    localStorage.setItem(USER_ID_KEY, "3");
}

afterEach(() => {
    cleanup();
    clearStoredAuth();
    vi.unstubAllGlobals();
});

it("loads previews and history, sends and receives, and restores messages after sign-in", async () => {
    const history = [initialMessage];
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
        if (url.endsWith("/conversations")) {
            return Response.json([{ ...conversation, latestMessage: history.at(-1) }]);
        }
        if (url.endsWith("/conversations/7")) {
            return Response.json(conversation);
        }
        if (url.endsWith("/conversations/7/messages")) {
            if (options?.method === "POST") {
                const sent = {
                    ...initialMessage,
                    id: 2,
                    senderId: 3,
                    content: JSON.parse(options.body as string).content,
                    createdAt: "2026-02-01T10:01:00Z",
                };
                history.push(sent);
                return Response.json(sent, { status: 201 });
            }
            return Response.json(history);
        }
        throw new Error(`Unexpected request ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("WebSocket", ChatSocket);
    signIn("first-session");

    const page = render(<MessagesPage initialConversationId={null} />);
    const inbox = await screen.findByRole("list", { name: "Conversations" });
    expect(within(inbox).getByText("Parking is available.")).toBeTruthy();
    fireEvent.click(within(inbox).getByRole("button", { name: /Maria Pop/ }));
    const chat = screen.getByRole("region", { name: "Open conversation" });
    expect(screen.queryByRole("list", { name: "Conversations" })).toBeNull();
    expect(await within(chat).findByText("Parking is available.")).toBeTruthy();

    fireEvent.change(within(chat).getByRole("textbox", { name: "Message" }), {
        target: { value: "Thanks!" },
    });
    fireEvent.click(within(chat).getByRole("button", { name: "Send message" }));
    expect(await within(chat).findByText("Thanks!")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/conversations/7/messages"),
        expect.objectContaining({ method: "POST", body: JSON.stringify({ content: "Thanks!" }) }),
    );

    const received = {
        ...initialMessage,
        id: 3,
        content: "You can park by the gate.",
        createdAt: "2026-02-01T10:02:00Z",
    };
    act(() => {
        ChatSocket.current.onopen?.();
        ChatSocket.current.receive(encodeFrame("CONNECTED"));
        history.push(received);
        ChatSocket.current.receive(encodeFrame("MESSAGE", { subscription: "sub-0" }, JSON.stringify(received)));
    });
    expect(ChatSocket.current.send).toHaveBeenCalledWith(expect.stringContaining("/topic/conversations/7"));
    expect(await within(chat).findByText(received.content)).toBeTruthy();
    fireEvent.click(within(chat).getByRole("button", { name: "Back to conversations" }));
    expect(screen.queryByRole("region", { name: "Open conversation" })).toBeNull();
    const restoredInbox = screen.getByRole("list", { name: "Conversations" });
    expect(await within(restoredInbox).findByText(received.content)).toBeTruthy();

    page.unmount();
    clearStoredAuth();
    signIn("second-session");
    render(<MessagesPage initialConversationId={7} />);
    const reopened = screen.getByRole("region", { name: "Open conversation" });
    expect(await within(reopened).findByText("Thanks!")).toBeTruthy();
    expect(within(reopened).getByText(received.content)).toBeTruthy();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/conversations/7/messages"),
        expect.objectContaining({ headers: { Authorization: "Bearer second-session" } }),
    ));
});

it("opens the other participant's profile from a conversation", async () => {
    vi.stubGlobal("WebSocket", ChatSocket);
    signIn("session");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
        if (url.endsWith("/conversations")) return Response.json([conversation]);
        if (url.endsWith("/conversations/7")) return Response.json(conversation);
        if (url.endsWith("/conversations/7/messages")) return Response.json([]);
        if (url.endsWith("/users/5/public-profile")) {
            return Response.json({ gender: "Female", bio: "I enjoy hiking.", email: "private@example.test" });
        }
        throw new Error(`Unexpected request ${url}`);
    }));

    render(<MessagesPage initialConversationId={7} />);
    fireEvent.click(await screen.findByRole("button", { name: "View profile" }));
    const profile = await screen.findByRole("dialog", { name: "Maria Pop" });
    expect(await within(profile).findByText("I enjoy hiking.")).toBeTruthy();
    expect(within(profile).getByText("Gender: Female")).toBeTruthy();
    expect(within(profile).queryByText("private@example.test")).toBeNull();
});
