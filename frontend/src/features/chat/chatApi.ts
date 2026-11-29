import { getAuthHeaders } from "@/lib/auth";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

/** WebSocket endpoint of the chat, on the same host as the REST API. */
export const CHAT_SOCKET_URL = `${API_URL.replace(/^http/, "ws")}/ws`;

export const MAX_MESSAGE_LENGTH = 2000;

export interface Conversation {
    id: number;
    swapRequestId: number;
    readOnly: boolean;
    createdAt?: string;
}

export interface ChatMessage {
    id: number;
    conversationId: number;
    senderId: number;
    senderName?: string;
    content: string;
    createdAt: string;
}

async function checkResponse(response: Response, fallback: string): Promise<void> {
    if (response.ok) return;
    const body: unknown = await response.json().catch(() => null);
    const message = body && typeof body === "object" && "message" in body && typeof body.message === "string"
        ? body.message
        : fallback;
    throw new Error(message);
}

export async function getConversation(swapRequestId: number, signal?: AbortSignal): Promise<Conversation> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${swapRequestId}/conversation`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, "Could not load the conversation");
    return (await response.json()) as Conversation;
}

/** Message history, oldest first; with `afterId`, only the messages sent after that one. */
export async function getMessages(swapRequestId: number, afterId?: number, signal?: AbortSignal): Promise<ChatMessage[]> {
    const query = afterId != null ? `?afterId=${afterId}` : "";
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${swapRequestId}/messages${query}`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, "Could not load messages");
    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as ChatMessage[]) : [];
}

export async function sendMessage(swapRequestId: number, content: string): Promise<ChatMessage> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${swapRequestId}/messages`, {
        method: "POST",
        headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
    });
    await checkResponse(response, "Could not send the message");
    return (await response.json()) as ChatMessage;
}
