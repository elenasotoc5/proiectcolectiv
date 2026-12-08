import { useCallback, useEffect, useRef, useState } from "react";

import i18n from "i18next";
import { getStoredAccessToken } from "@/lib/auth";
import {
    CHAT_SOCKET_URL,
    ChatApiError,
    getConversation,
    getMessages,
    sendMessage,
    type ChatMessage,
    type Conversation,
} from "./chatApi";
import { lastMessageId, mergeMessages } from "./messageList";
import { StompClient, type ConnectionState } from "./stompClient";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";
import { errorMessageProducer } from "@/i18n/apiErrors";

/** State starts fresh per mount: render the consumer with `key={swapRequestId}`. */
export function useChat(swapRequestId: number) {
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
                const loaded = await getConversation(swapRequestId, controller.signal);
                const history = await getMessages(swapRequestId, undefined, controller.signal);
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
                        getMessages(swapRequestId, lastMessageId(messagesRef.current), controller.signal)
                            .then(addMessages)
                            .catch(() => {});
                    },
                });
                client.subscribe(`/topic/conversations/${loaded.id}`, (body) => {
                    try {
                        addMessages([JSON.parse(body) as ChatMessage]);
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
    }, [swapRequestId, addMessages, setLoadError]);

    const send = useCallback(
        async (content: string) => {
            try {
                addMessages([await sendMessage(swapRequestId, content)]);
            } catch (err) {
                if (err instanceof ChatApiError && err.status === 409) {
                    setConversation((current) => (current ? { ...current, readOnly: true } : current));
                }
                throw err;
            }
        },
        [swapRequestId, addMessages],
    );

    return { conversation, messages, loading, loadError, connection, connectionError, send };
}
