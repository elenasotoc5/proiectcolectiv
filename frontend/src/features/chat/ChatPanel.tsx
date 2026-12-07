import { useState, type FormEvent, type KeyboardEvent } from "react";
import { format, isToday, parseISO } from "date-fns";
import { AlertCircle, Loader2, Lock, MessageCircle, SendHorizontal, UserRound, WifiOff } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Message, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message";
import {
    MessageScroller,
    MessageScrollerButton,
    MessageScrollerContent,
    MessageScrollerItem,
    MessageScrollerProvider,
    MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Textarea } from "@/components/ui/textarea";
import { getStoredUserId } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { MAX_MESSAGE_LENGTH, type ChatMessage, type ChatTarget } from "./chatApi";
import PublicProfileDialog from "./PublicProfileDialog";
import type { ConnectionState } from "./stompClient";
import { useChat } from "./useChat";

type ChatPanelProps = ChatTarget & {
    closed?: boolean;
    onActivity?: () => void;
};

function formatTime(createdAt: string): string {
    const date = parseISO(createdAt);
    return isToday(date) ? format(date, "HH:mm") : format(date, "MMM d, HH:mm");
}

function ConnectionBadge({ state }: { state: ConnectionState }) {
    const style = {
        connected: { label: "Live", className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700" },
        connecting: { label: "Connecting…", className: "border-amber-500/30 bg-amber-500/10 text-amber-700" },
        disconnected: { label: "Offline", className: "border-destructive/30 bg-destructive/10 text-destructive" },
    }[state];
    return (
        <Badge variant="outline" className={cn("rounded-full", style.className)}>
            {style.label}
        </Badge>
    );
}

function ChatBubble({ message, mine }: { message: ChatMessage; mine: boolean }) {
    const align = mine ? "end" : "start";
    return (
        <Message align={align}>
            <MessageContent>
                <MessageHeader>{mine ? "You" : message.senderName || "Other participant"}</MessageHeader>
                <Bubble align={align} variant={mine ? "default" : "muted"}>
                    <BubbleContent className="whitespace-pre-wrap text-sm">{message.content}</BubbleContent>
                </Bubble>
                <MessageFooter>
                    <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                </MessageFooter>
            </MessageContent>
        </Message>
    );
}

export default function ChatPanel(props: ChatPanelProps) {
    const { closed = false, onActivity } = props;
    const fromSwapRequest = "swapRequestId" in props;
    const chatId = fromSwapRequest ? props.swapRequestId : props.conversationId;
    const { conversation, messages, loading, loadError, connection, connectionError, send } = useChat(chatId, fromSwapRequest, onActivity);
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useState("");
    const [profileOpen, setProfileOpen] = useState(false);
    const myId = getStoredUserId();

    const readOnly = closed || Boolean(conversation?.readOnly);
    const trimmed = draft.trim();
    const tooLong = trimmed.length > MAX_MESSAGE_LENGTH;
    const canSend = !readOnly && !sending && trimmed.length > 0 && !tooLong;

    const submit = async (event?: FormEvent) => {
        event?.preventDefault();
        if (!canSend) return;
        setSending(true);
        setSendError("");
        try {
            await send(trimmed);
            setDraft("");
        } catch (err) {
            setSendError(err instanceof Error ? err.message : "Could not send the message");
        } finally {
            setSending(false);
        }
    };

    const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void submit();
        }
    };

    return (
        <Card className="overflow-hidden">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b">
                {conversation ? (
                    <div className="flex min-w-0 items-center gap-3">
                        <Avatar size="lg">
                            <AvatarImage src={conversation.otherUserAvatarUrl ?? undefined} alt="" />
                            <AvatarFallback><UserRound className="size-5" /></AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                            <CardTitle className="break-words text-lg">
                                {conversation.otherUserName || "Other participant"}
                            </CardTitle>
                            <Button variant="link" className="h-auto p-0 text-xs" onClick={() => setProfileOpen(true)}>
                                View profile
                            </Button>
                        </div>
                    </div>
                ) : (
                    <CardTitle className="flex items-center gap-2 text-lg">
                        <MessageCircle className="size-5" />
                        Messages
                    </CardTitle>
                )}
                {!loading && !loadError && !readOnly && <ConnectionBadge state={connection} />}
            </CardHeader>
            {profileOpen && conversation && (
                <PublicProfileDialog conversation={conversation} onClose={() => setProfileOpen(false)} />
            )}

            <CardContent className="p-0">
                {loading ? (
                    <div className="flex h-72 items-center justify-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="size-4 animate-spin" />
                        Loading messages...
                    </div>
                ) : loadError ? (
                    <div role="alert" className="m-4 flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                        <AlertCircle className="size-4 shrink-0" />
                        {loadError}
                    </div>
                ) : (
                    <>
                        {!readOnly && connectionError ? (
                            <p role="alert" className="flex items-center gap-2 border-b bg-destructive/10 px-4 py-2 text-xs text-destructive">
                                <WifiOff className="size-3.5 shrink-0" />
                                Live updates stopped. Reload the page to try again.
                            </p>
                        ) : !readOnly && connection === "disconnected" ? (
                            <p role="status" className="flex items-center gap-2 border-b bg-amber-500/10 px-4 py-2 text-xs text-amber-700">
                                <WifiOff className="size-3.5 shrink-0" />
                                Connection lost. Reconnecting… You can still send messages.
                            </p>
                        ) : null}

                        <div className="h-96">
                            <MessageScrollerProvider autoScroll defaultScrollPosition="end">
                                <MessageScroller>
                                    <MessageScrollerViewport aria-label="Conversation">
                                        <MessageScrollerContent className="gap-3 p-4">
                                            {messages.length === 0 ? (
                                                <p className="m-auto text-sm text-muted-foreground">
                                                    {readOnly ? "No messages were exchanged." : "No messages yet. Say hello!"}
                                                </p>
                                            ) : (
                                                messages.map((message) => (
                                                    <MessageScrollerItem key={message.id} messageId={String(message.id)}>
                                                        <ChatBubble message={message} mine={message.senderId === myId} />
                                                    </MessageScrollerItem>
                                                ))
                                            )}
                                        </MessageScrollerContent>
                                    </MessageScrollerViewport>
                                    <MessageScrollerButton />
                                </MessageScroller>
                            </MessageScrollerProvider>
                        </div>
                    </>
                )}
            </CardContent>

            {!loading && !loadError && (
                <CardFooter className="flex-col items-stretch gap-2 border-t pt-4">
                    {readOnly ? (
                        <p className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Lock className="size-4" />
                            This swap request is closed, so the conversation is read-only.
                        </p>
                    ) : (
                        <form onSubmit={(event) => void submit(event)} className="flex items-end gap-2">
                            <div className="flex-1 space-y-1">
                                <Textarea
                                    value={draft}
                                    onChange={(event) => setDraft(event.target.value)}
                                    onKeyDown={onKeyDown}
                                    placeholder="Write a message…"
                                    aria-label="Message"
                                    rows={2}
                                    disabled={sending}
                                    className="max-h-40 resize-none"
                                />
                                {tooLong && (
                                    <p className="text-xs text-destructive">
                                        {trimmed.length}/{MAX_MESSAGE_LENGTH} characters: shorten the message to send it.
                                    </p>
                                )}
                            </div>
                            <Button type="submit" disabled={!canSend} aria-label="Send message">
                                {sending ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
                                Send
                            </Button>
                        </form>
                    )}
                    {sendError && (
                        <p role="alert" className="text-sm text-destructive">
                            {sendError}
                        </p>
                    )}
                </CardFooter>
            )}
        </Card>
    );
}
