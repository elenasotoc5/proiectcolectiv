import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import i18n from "i18next";
import { getStoredAccessToken } from "@/lib/auth";
import {
    CHAT_SOCKET_URL,
    ChatApiError,
    getConversation,
    getMessages,
    sendMessage,
    type ChatMessage,
    type ChatTarget,
    type Conversation,
} from "./chatApi";
import { lastMessageId, mergeMessages } from "./messageList";
import { StompClient, type ConnectionState } from "./stompClient";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";
import { errorMessageProducer } from "@/i18n/apiErrors";

export function useChat(chatId: number, fromSwapRequest: boolean, onActivity?: () => void) {
    const target = useMemo<ChatTarget>(
        () => fromSwapRequest ? { swapRequestId: chatId } : { conversationId: chatId },
        [chatId, fromSwapRequest],
    );
    const [conversation, setConversation] = useState<Conversation | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useLocalizedMessage();
    const [connection, setConnection] = useState<ConnectionState>("connecting");
    const [connectionError, setConnectionError] = useState("");
    const messagesRef = useRef<ChatMessage[]>([]);

    const addMessages = useCallback((incoming: ChatMessage[]) => {
        setMessages((previous) => {
            const merged = mergeMessages(previous, incoming);
            messagesRef.current = merged;
            return merged;
        });
    }, []);

    useEffect(() => {
        const controller = new AbortController();
        let client: StompClient | null = null;

        (async () => {
            try {
                const loaded = await getConversation(target, controller.signal);
                const history = await getMessages(target, undefined, controller.signal);
                if (controller.signal.aborted) return;
                setConversation(loaded);
                addMessages(history);
                setLoading(false);

                client = new StompClient({
                    url: CHAT_SOCKET_URL,
                    getToken: getStoredAccessToken,
                    onStateChange: setConnection,
                    onError: setConnectionError,
                    onConnected: () => {
                        setConnectionError("");
                        // Subscribed before fetching, so nothing falls in between.
                        const afterId = fromSwapRequest ? lastMessageId(messagesRef.current) : undefined;
                        getMessages(target, afterId, controller.signal)
                            .then(addMessages)
                            .catch(() => {});
                    },
                });
                client.subscribe(`/topic/conversations/${loaded.id}`, (body) => {
                    try {
                        const message = JSON.parse(body) as ChatMessage;
                        if (message.conversationId === loaded.id) {
                            addMessages([message]);
                            onActivity?.();
                        }
                    } catch {
                        // Malformed frame.
                    }
                });
                client.activate();
            } catch (err) {
                if (controller.signal.aborted) return;
                setLoadError(errorMessageProducer(err, () => i18n.t("chat.loadConversationFailed")));
                setLoading(false);
            }
        })();

        return () => {
            controller.abort();
            client?.deactivate();
        };
    }, [target, fromSwapRequest, addMessages, onActivity, setLoadError]);

    const send = useCallback(
        async (content: string) => {
            try {
                addMessages([await sendMessage(target, content)]);
                onActivity?.();
            } catch (err) {
                if (err instanceof ChatApiError && err.status === 409) {
                    setConversation((current) => (current ? { ...current, readOnly: true } : current));
                }
                throw err;
            }
        },
        [target, addMessages, onActivity],
    );

    return { conversation, messages, loading, loadError, connection, connectionError, send };
}
