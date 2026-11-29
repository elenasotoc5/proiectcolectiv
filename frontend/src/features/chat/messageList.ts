import type { ChatMessage } from "./chatApi";

/**
 * Adds incoming messages to the list without duplicates: the sender gets their own message both
 * from the REST response and from the WebSocket, and recovered history can overlap live updates.
 * Keeps chronological order (creation time, then id), like the server.
 */
export function mergeMessages(existing: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
    if (incoming.length === 0) return existing;
    const byId = new Map(existing.map((message) => [message.id, message]));
    let changed = false;
    for (const message of incoming) {
        if (!byId.has(message.id)) {
            byId.set(message.id, message);
            changed = true;
        }
    }
    if (!changed) return existing;
    return [...byId.values()].sort(
        (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id - b.id,
    );
}

/** Highest message id seen, used to ask the server only for what was missed. */
export function lastMessageId(messages: ChatMessage[]): number | undefined {
    return messages.reduce<number | undefined>((max, m) => (max === undefined || m.id > max ? m.id : max), undefined);
}
