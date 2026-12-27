import { getAuthHeaders } from "@/lib/auth";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");
const types = ["HOME_LIKED", "MUTUAL_MATCH", "SWAP_RECEIVED", "SWAP_ACCEPTED", "SWAP_REJECTED", "MESSAGE_RECEIVED"] as const;

export interface NotificationItem {
    id: number;
    type: typeof types[number];
    subject: string;
    targetId: number;
    createdAt: string;
    read: boolean;
}

interface NotificationPage {
    items: NotificationItem[];
    unreadCount: number;
    hasMore: boolean;
}

async function request(path: string, method: "GET" | "PATCH", signal: AbortSignal) {
    const response = await fetch(`${API_URL}/api/v1/notifications${path}`, {
        headers: getAuthHeaders(),
        method,
        signal,
    });
    if (!response.ok) throw new Error(String(response.status));
    return response;
}

function validCount(value: number) {
    return Number.isSafeInteger(value) && value >= 0;
}

function validItem(item: NotificationItem) {
    return item && types.includes(item.type) && typeof item.read === "boolean"
        && typeof item.subject === "string" && Number.isFinite(Date.parse(item.createdAt))
        && Number.isSafeInteger(item.id) && item.id > 0
        && Number.isSafeInteger(item.targetId) && item.targetId > 0;
}

export async function getNotifications(signal: AbortSignal, beforeId?: number): Promise<NotificationPage> {
    const response = await request(beforeId ? `?beforeId=${beforeId}` : "", "GET", signal);
    const page: NotificationPage = await response.json();
    if (!Array.isArray(page.items) || !page.items.every(validItem)
        || !validCount(page.unreadCount) || typeof page.hasMore !== "boolean") {
        throw new Error("Invalid notification page");
    }
    return page;
}

export async function getUnreadCount(signal: AbortSignal): Promise<number> {
    const response = await request("/unread-count", "GET", signal);
    const value = await response.json();
    if (!validCount(value)) throw new Error("Invalid unread count");
    return value;
}

export async function markRead(signal: AbortSignal, id?: number) {
    await request(id ? `/${id}/read` : "/read-all", "PATCH", signal);
}
