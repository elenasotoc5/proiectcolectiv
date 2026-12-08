import i18n from "i18next";
import { getAuthHeaders } from "@/lib/auth";
import { apiErrorText, LocalizedApiError } from "@/i18n/apiErrors";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

export const CHAT_SOCKET_URL = `${API_URL.replace(/^http/, "ws")}/ws`;

export const MAX_MESSAGE_LENGTH = 2000;

export interface Conversation {
    id: number;
    swapRequestId?: number;
    readOnly: boolean;
    createdAt: string;
    otherUserId: number;
    otherUserName: string;
    otherUserAvatarUrl?: string | null;
    latestMessage?: ChatMessage | null;
}

export type ChatTarget = { conversationId: number } | { swapRequestId: number };

export interface ChatMessage {
    id: number;
    conversationId: number;
    senderId: number;
    senderName?: string;
    content: string;
    createdAt: string;
}

export class ChatApiError extends LocalizedApiError {
    constructor(apiMessage: string | undefined, fallback: () => string, status: number) {
        super(apiMessage, fallback, status);
        this.name = "ChatApiError";
    }
}

async function checkResponse(response: Response, fallback: () => string): Promise<void> {
    if (response.ok) return;
    const body: unknown = await response.json().catch(() => null);
    throw new ChatApiError(apiErrorText(body), fallback, response.status);
}

const CONVERSATIONS_URL = `${API_URL}/api/v1/conversations`;

function chatUrl(target: ChatTarget): string {
    return "swapRequestId" in target
        ? `${API_URL}/api/v1/swap-requests/${target.swapRequestId}`
        : `${CONVERSATIONS_URL}/${target.conversationId}`;
}

export async function listConversations(signal?: AbortSignal): Promise<Conversation[]> {
    const response = await fetch(CONVERSATIONS_URL, { headers: getAuthHeaders(), signal });
    await checkResponse(response, () => i18n.t("chat.loadConversationsFailed"));
    return (await response.json()) as Conversation[];
}

export async function openConversation(otherUserId: number, signal?: AbortSignal): Promise<Conversation> {
    const response = await fetch(`${CONVERSATIONS_URL}/with/${otherUserId}`, {
        method: "POST",
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, () => i18n.t("chat.openConversationFailed"));
    return (await response.json()) as Conversation;
}

export async function getConversation(target: ChatTarget, signal?: AbortSignal): Promise<Conversation> {
    const url = chatUrl(target) + ("swapRequestId" in target ? "/conversation" : "");
    const response = await fetch(url, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, () => i18n.t("chat.loadConversationFailed"));
    return (await response.json()) as Conversation;
}

export async function getMessages(target: ChatTarget, afterId?: number, signal?: AbortSignal): Promise<ChatMessage[]> {
    const query = afterId != null ? `?afterId=${afterId}` : "";
    const response = await fetch(`${chatUrl(target)}/messages${query}`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, () => i18n.t("chat.loadMessagesFailed"));
    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as ChatMessage[]) : [];
}

export async function sendMessage(target: ChatTarget, content: string): Promise<ChatMessage> {
    const response = await fetch(`${chatUrl(target)}/messages`, {
        method: "POST",
        headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
    });
    await checkResponse(response, () => i18n.t("chat.sendFailed"));
    return (await response.json()) as ChatMessage;
}
