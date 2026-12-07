import i18n from "i18next";
import { getAuthHeaders } from "@/lib/auth";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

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

export class ChatApiError extends Error {
    readonly status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "ChatApiError";
        this.status = status;
    }
}

function errorText(body: unknown): string | undefined {
    if (!body || typeof body !== "object") return undefined;
    for (const key of ["message", "detail"] as const) {
        const value = (body as Record<string, unknown>)[key];
        if (typeof value === "string" && value.trim()) return value;
    }
    return undefined;
}

async function checkResponse(response: Response, fallback: string): Promise<void> {
    if (response.ok) return;
    const body: unknown = await response.json().catch(() => null);
    throw new ChatApiError(errorText(body) ?? fallback, response.status);
}

export async function getConversation(swapRequestId: number, signal?: AbortSignal): Promise<Conversation> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${swapRequestId}/conversation`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, i18n.t("chat.loadConversationFailed"));
    return (await response.json()) as Conversation;
}

export async function getMessages(swapRequestId: number, afterId?: number, signal?: AbortSignal): Promise<ChatMessage[]> {
    const query = afterId != null ? `?afterId=${afterId}` : "";
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${swapRequestId}/messages${query}`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, i18n.t("chat.loadMessagesFailed"));
    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as ChatMessage[]) : [];
}

export async function sendMessage(swapRequestId: number, content: string): Promise<ChatMessage> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${swapRequestId}/messages`, {
        method: "POST",
        headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
    });
    await checkResponse(response, i18n.t("chat.sendFailed"));
    return (await response.json()) as ChatMessage;
}
