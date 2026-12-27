import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import App from "@/App";
import i18n from "@/i18n";
import { TOKEN_KEY, USER_ID_KEY } from "@/lib/auth";
import { encodeFrame } from "@/features/chat/stompClient";
import type { NotificationItem } from "./notificationsApi";

vi.mock("@/features/dashboard/DashboardPage", () => ({ default: () => null }));
vi.mock("@/features/chat/ChatPanel", () => ({
    default: ({ conversationId }: { conversationId: number }) => <p>chat-{conversationId}</p>,
}));
vi.mock("@/features/home/AddHomePage", () => ({ default: () => <p>my-home</p> }));
vi.mock("@/features/home/HomeDetailsPage", () => ({
    default: ({ homeId }: { homeId: number }) => <p>home-{homeId}</p>,
}));
vi.mock("@/features/swap-requests/SwapRequestsPage", () => ({
    default: ({ initialRequest }: { initialRequest: { id: number; direction: string } }) =>
        <p>{initialRequest.direction}-{initialRequest.id}</p>,
}));

const item: NotificationItem = {
    id: 8,
    type: "MESSAGE_RECEIVED",
    targetId: 42,
    subject: "Ana",
    createdAt: "2026-03-01T10:00:00Z",
    read: false,
};

class NotificationSocket {
    static current: NotificationSocket;
    readyState = 1;
    onopen: (() => void) | null = null;
    onclose: (() => void) | null = null;
    onmessage: ((event: { data: string }) => void) | null = null;
    send = vi.fn();
    close = vi.fn();

    constructor() {
        NotificationSocket.current = this;
    }

    connect() {
        this.onopen?.();
        this.onmessage?.({ data: encodeFrame("CONNECTED", { version: "1.2" }) });
    }

    changed() {
        this.onmessage?.({ data: encodeFrame("MESSAGE", { subscription: "sub-0" }, "changed") });
    }
}

beforeEach(() => {
    localStorage.setItem(TOKEN_KEY, "test");
    localStorage.setItem(USER_ID_KEY, "7");
    vi.stubGlobal("WebSocket", NotificationSocket);
    vi.stubGlobal("ResizeObserver", class {
        observe() {}
        unobserve() {}
        disconnect() {}
    });
});

afterEach(async () => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
    await i18n.changeLanguage("en");
});

function renderInbox(initial: NotificationItem[]) {
    let items = initial;
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
        if (url.endsWith("/conversations")) return Response.json([]);
        if (options?.method === "PATCH") {
            items = items.map(entry => url.endsWith("/read-all") || url.endsWith(`/${entry.id}/read`)
                ? { ...entry, read: true } : entry);
            return new Response(null, { status: 204 });
        }
        const unreadCount = items.filter(entry => !entry.read).length;
        if (url.endsWith("/unread-count")) return Response.json(unreadCount);
        return Response.json({ items, unreadCount, hasMore: false });
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<MemoryRouter><App /></MemoryRouter>);
    return fetchMock;
}

it("keeps the bell in the brand row on desktop, collapsed and mobile layouts", async () => {
    renderInbox([item]);
    const bell = await screen.findByRole("button", { name: "Unread notifications (1)" });
    expect(bell.parentElement).toBe(screen.getByText("LifeSwap").parentElement?.parentElement);
    expect(bell.closest("nav")).toBeNull();
    expect(bell.textContent).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(screen.getByTitle("Notifications").parentElement).toBe(screen.getByAltText("LifeSwap").parentElement);
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const mobileRow = screen.getByText("LifeSwap").parentElement?.parentElement;
    expect(mobileRow?.querySelector("button[title='Notifications'] .notification-dot")).toBeTruthy();
});

it("refreshes the open list on a private event and synchronizes reads from another session", async () => {
    const items: NotificationItem[] = [];
    renderInbox(items);
    const socket = NotificationSocket.current;
    await act(async () => socket.connect());
    expect(socket.send).toHaveBeenCalledWith(expect.stringContaining("Authorization:Bearer test"));
    expect(socket.send).toHaveBeenCalledWith(expect.stringContaining("destination:/topic/notifications/7"));
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("You have no notifications yet.")).toBeTruthy();
    expect(screen.getByTitle("Notifications").querySelector(".notification-dot")).toBeNull();
    items.push(item);
    await act(async () => socket.changed());
    expect(await screen.findByText("Ana")).toBeTruthy();
    expect(screen.getByTitle("Notifications").querySelector(".notification-dot")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unread notifications (1)" })).toBeTruthy();
    items[0] = { ...item, read: true };
    await act(async () => socket.changed());
    expect(screen.queryByTitle("Mark as read")).toBeNull();
    expect(screen.getByTitle("Notifications").querySelector(".notification-dot")).toBeNull();
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
});

it("updates the closed badge without polling and resynchronizes after reconnect", async () => {
    vi.useFakeTimers();
    const items: NotificationItem[] = [];
    const fetchMock = renderInbox(items);
    const socket = NotificationSocket.current;
    await act(async () => socket.connect());
    fetchMock.mockClear();
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(fetchMock).not.toHaveBeenCalled();
    items.push(item);
    await act(async () => socket.changed());
    expect(screen.getByRole("button", { name: "Unread notifications (1)" })).toBeTruthy();
    socket.onclose?.();
    items.push({ ...item, id: 9 });
    await act(() => vi.advanceTimersByTimeAsync(1000));
    const next = NotificationSocket.current;
    expect(next).not.toBe(socket);
    await act(async () => next.connect());
    expect(next.send).toHaveBeenCalledWith(expect.stringContaining("destination:/topic/notifications/7"));
    expect(screen.getByRole("button", { name: "Unread notifications (2)" })).toBeTruthy();
    cleanup();
    expect(next.close).toHaveBeenCalledOnce();
});

it("resyncs when a change arrives during the first page request", async () => {
    const fetchMock = renderInbox([item]);
    const socket = NotificationSocket.current;
    await act(async () => socket.connect());
    let finish!: (response: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
    fireEvent.click(screen.getByTitle("Notifications"));
    expect(await screen.findByText("Loading notifications…")).toBeTruthy();
    socket.changed();
    finish(Response.json({ items: [], unreadCount: 0, hasMore: false }));
    expect(await screen.findByText("Ana")).toBeTruthy();
});

it("switches conversations when the messages page is already open", async () => {
    renderInbox([item, { ...item, id: 9, targetId: 55, subject: "Maria" }]);
    fireEvent.click(await screen.findByRole("button", { name: "Unread notifications (2)" }));
    fireEvent.click(await screen.findByText("Ana"));
    expect(await screen.findByText("chat-42")).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Unread notifications (1)" }));
    fireEvent.click(await screen.findByText("Maria"));
    expect(await screen.findByText("chat-55")).toBeTruthy();
});

it("updates the badge for individual and bulk reads and translates the open panel", async () => {
    renderInbox([item, { ...item, id: 9, type: "HOME_LIKED", subject: "Home" }]);
    fireEvent.click(await screen.findByRole("button", { name: "Unread notifications (2)" }));
    fireEvent.click((await screen.findAllByTitle("Mark as read"))[0]);
    expect(await screen.findByRole("button", { name: "Unread notifications (1)" })).toBeTruthy();
    await act(() => i18n.changeLanguage("ro"));
    expect(screen.getByText("Ai primit un mesaj nou")).toBeTruthy();
    fireEvent.click(screen.getByText("Marchează toate ca citite"));
    await waitFor(() => expect(screen.queryByTitle("Marchează ca citită")).toBeNull());
    expect(screen.getByRole("button", { name: "Notificări" })).toBeTruthy();
});

it("shows a loading state and lets the user retry a failed request", async () => {
    const fetchMock = renderInbox([]);
    let finish!: (response: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("Loading notifications…")).toBeTruthy();
    finish(new Response(null, { status: 500 }));
    fireEvent.click(await screen.findByText("Try again"));
    expect(await screen.findByText("You have no notifications yet.")).toBeTruthy();
});

it("keeps an unread notification when saving fails", async () => {
    const fetchMock = renderInbox([item]);
    fireEvent.click(await screen.findByRole("button", { name: "Unread notifications (1)" }));
    const button = await screen.findByTitle("Mark as read");
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByTitle("Mark as read")).toBeTruthy();
});

it.each([
    ["HOME_LIKED", "my-home"],
    ["MUTUAL_MATCH", "home-42"],
    ["SWAP_RECEIVED", "received-42"],
    ["SWAP_ACCEPTED", "sent-42"],
    ["SWAP_REJECTED", "sent-42"],
    ["MESSAGE_RECEIVED", "chat-42"],
] as const)("opens the destination for %s and marks it as read", async (type, destination) => {
    const fetchMock = renderInbox([{ ...item, type }]);
    fireEvent.click(await screen.findByRole("button", { name: "Unread notifications (1)" }));
    fireEvent.click(await screen.findByText("Ana"));
    expect(await screen.findByText(destination)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/notifications\/8\/read$/), expect.objectContaining({ method: "PATCH" }));
});
