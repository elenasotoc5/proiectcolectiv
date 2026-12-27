import { useCallback, useEffect, useRef, useState } from "react";
import { CHAT_SOCKET_URL } from "@/features/chat/chatApi";
import { StompClient } from "@/features/chat/stompClient";
import { getStoredAccessToken, getStoredUserId } from "@/lib/auth";
import { getNotifications, getUnreadCount, markRead, type NotificationItem } from "./notificationsApi";

export function useNotifications() {
    const [count, setCount] = useState(0);
    const [items, setItems] = useState<NotificationItem[]>([]);
    const [hasMore, setHasMore] = useState(false);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<"loadError" | "saveError" | null>(null);
    const active = useRef<AbortController | null>(null);
    const countRequest = useRef<AbortController | null>(null);
    const pending = useRef(false);
    const open = useRef(false);
    const pages = useRef(1);

    const load = useCallback(async function refresh(beforeId?: number): Promise<void> {
        if (active.current) {
            pending.current = true;
            return;
        }
        countRequest.current?.abort();
        const controller = new AbortController();
        const { signal } = controller;
        if (!open.current) {
            countRequest.current = controller;
            try {
                const unread = await getUnreadCount(signal);
                if (!signal.aborted) setCount(unread);
            } catch {
                if (!signal.aborted) setError("loadError");
            }
            return;
        }
        active.current = controller;
        try {
            setLoading(true);
            setError(null);
            let page = await getNotifications(signal, beforeId);
            const loaded = [...page.items];
            let fetched = 1;
            while (!beforeId && page.hasMore && fetched < pages.current && page.items.length && !signal.aborted) {
                page = await getNotifications(signal, page.items.at(-1)?.id);
                loaded.push(...page.items);
                fetched++;
            }
            if (signal.aborted) return;
            pages.current = beforeId ? pages.current + 1 : fetched;
            setItems(previous => beforeId ? [...previous, ...loaded] : loaded);
            setCount(page.unreadCount);
            setHasMore(page.hasMore);
        } catch {
            if (!signal.aborted) setError("loadError");
        } finally {
            if (!signal.aborted) {
                active.current = null;
                setLoading(false);
                if (pending.current) {
                    pending.current = false;
                    void refresh();
                }
            }
        }
    }, []);

    useEffect(() => {
        const refresh = () => { void load(); };
        const onVisibilityChange = () => {
            if (!document.hidden) refresh();
        };
        const userId = getStoredUserId();
        const client = new StompClient({
            url: CHAT_SOCKET_URL,
            getToken: getStoredAccessToken,
            onConnected: refresh,
        });
        refresh();
        if (userId && typeof WebSocket !== "undefined") {
            client.subscribe(`/topic/notifications/${userId}`, refresh);
            client.activate();
        }
        document.addEventListener("visibilitychange", onVisibilityChange);
        return () => {
            document.removeEventListener("visibilitychange", onVisibilityChange);
            client.deactivate();
            countRequest.current?.abort();
            active.current?.abort();
            active.current = null;
            pending.current = false;
        };
    }, [load]);

    async function read(id?: number) {
        if (active.current) return false;
        const controller = new AbortController();
        active.current = controller;
        setSaving(true);
        setError(null);
        try {
            await markRead(controller.signal, id);
            if (controller.signal.aborted) return false;
            setItems(previous => previous.map(item => !id || item.id === id ? { ...item, read: true } : item));
            setCount(previous => id ? Math.max(0, previous - 1) : 0);
            return true;
        } catch {
            if (!controller.signal.aborted) setError("saveError");
            return false;
        } finally {
            if (!controller.signal.aborted) {
                active.current = null;
                setSaving(false);
                if (pending.current) {
                    pending.current = false;
                    void load();
                }
            }
        }
    }

    function onOpenChange(isOpen: boolean) {
        open.current = isOpen;
        if (isOpen) {
            pages.current = 1;
            void load();
        }
    }

    return { count, items, hasMore, loading, saving, error, load, read, onOpenChange };
}
