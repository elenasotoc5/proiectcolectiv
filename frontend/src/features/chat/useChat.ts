import { useCallback, useEffect, useRef, useState } from "react";

import { getStoredAccessToken } from "@/lib/auth";
import {
    CHAT_SOCKET_URL,
    getConversation,
    getMessages,
    sendMessage,
    type ChatMessage,
    type Conversation,
} from "./chatApi";
import { lastMessageId, mergeMessages } from "./messageList";
import { StompClient, type ConnectionState } from "./stompClient";

/**
 * Loads a swap request's conversation and keeps it live: history over REST, new messages over the
 * WebSocket, and after every (re)connect the messages sent while the client was offline.
 * State starts fresh per mount: render the consumer with `key={swapRequestId}`.
 */
export function useChat(swapRequestId: number) {
    const [conversation, setConversation] = useState<Conversation | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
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
                        // Ignore malformed frames.
                    }
                });
                client.activate();
            } catch (err) {
                if (controller.signal.aborted) return;
                setLoadError(err instanceof Error ? err.message : "Could not load the conversation");
                setLoading(false);
            }
        })();

        return () => {
            controller.abort();
            client?.deactivate();
        };
    }, [swapRequestId, addMessages]);

    const send = useCallback(
        async (content: string) => {
            try {
                addMessages([await sendMessage(swapRequestId, content)]);
            } catch (err) {
                // The request was closed meanwhile: the server answered 409.
                if (err instanceof Error && err.message.includes("read-only")) {
                    setConversation((current) => (current ? { ...current, readOnly: true } : current));
                }
                throw err;
            }
        },
        [swapRequestId, addMessages],
    );

    return { conversation, messages, loading, loadError, connection, connectionError, send };
}
