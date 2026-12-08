import { useState, type FormEvent, type KeyboardEvent } from "react";
import { format, isToday, parseISO, type Locale } from "date-fns";
import { useTranslation } from "react-i18next";
import { AlertCircle, Loader2, Lock, MessageCircle, SendHorizontal, WifiOff } from "lucide-react";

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
import { useDateLocale } from "@/i18n/useDateLocale";
import { MAX_MESSAGE_LENGTH, type ChatMessage } from "./chatApi";
import type { ConnectionState } from "./stompClient";
import { useChat } from "./useChat";
import i18n from "i18next";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";
import { errorMessageProducer } from "@/i18n/apiErrors";

interface ChatPanelProps {
    swapRequestId: number;
    closed?: boolean;
}

function formatTime(createdAt: string, monthDayFormat: string, locale: Locale): string {
    const date = parseISO(createdAt);
    return isToday(date) ? format(date, "HH:mm") : format(date, `${monthDayFormat}, HH:mm`, { locale });
}

function ConnectionBadge({ state }: { state: ConnectionState }) {
    const { t } = useTranslation();
    const className = {
        connected: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
        connecting: "border-amber-500/30 bg-amber-500/10 text-amber-700",
        disconnected: "border-destructive/30 bg-destructive/10 text-destructive",
    }[state];
    return (
        <Badge variant="outline" className={cn("rounded-full", className)}>
            {t(`chat.status.${state}`)}
        </Badge>
    );
}

function ChatBubble({ message, mine }: { message: ChatMessage; mine: boolean }) {
    const { t } = useTranslation();
    const dateLocale = useDateLocale();
    const align = mine ? "end" : "start";
    return (
        <Message align={align}>
            <MessageContent>
                <MessageHeader>{mine ? t("chat.you") : message.senderName || t("chat.otherParticipant")}</MessageHeader>
                <Bubble align={align} variant={mine ? "default" : "muted"}>
                    <BubbleContent className="whitespace-pre-wrap text-sm">{message.content}</BubbleContent>
                </Bubble>
                <MessageFooter>
                    <time dateTime={message.createdAt}>{formatTime(message.createdAt, t("common.dateFormats.monthDay"), dateLocale)}</time>
                </MessageFooter>
            </MessageContent>
        </Message>
    );
}

export default function ChatPanel({ swapRequestId, closed = false }: ChatPanelProps) {
    const { t } = useTranslation();
    const { conversation, messages, loading, loadError, connection, connectionError, send } = useChat(swapRequestId);
    const [draft, setDraft] = useState("");
    const [sending, setSending] = useState(false);
    const [sendError, setSendError] = useLocalizedMessage();
    const myId = getStoredUserId();

    const readOnly = closed || Boolean(conversation?.readOnly);
    const trimmed = draft.trim();
    const tooLong = trimmed.length > MAX_MESSAGE_LENGTH;
    const canSend = !readOnly && !sending && trimmed.length > 0 && !tooLong;

    const submit = async (event?: FormEvent) => {
        event?.preventDefault();
        if (!canSend) return;
        setSending(true);
        setSendError(null);
        try {
            await send(trimmed);
            setDraft("");
        } catch (err) {
            setSendError(errorMessageProducer(err, () => i18n.t("chat.sendFailed")));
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
            <CardHeader className="flex flex-row items-center justify-between gap-3 border-b">
                <CardTitle className="flex items-center gap-2 text-lg">
                    <MessageCircle className="size-5" />
                    {t("chat.title")}
                </CardTitle>
                {!loading && !loadError && !readOnly && <ConnectionBadge state={connection} />}
            </CardHeader>

            <CardContent className="p-0">
                {loading ? (
                    <div className="flex h-72 items-center justify-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="size-4 animate-spin" />
                        {t("chat.loading")}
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
                                {t("chat.liveStopped")}
                            </p>
                        ) : !readOnly && connection === "disconnected" ? (
                            <p role="status" className="flex items-center gap-2 border-b bg-amber-500/10 px-4 py-2 text-xs text-amber-700">
                                <WifiOff className="size-3.5 shrink-0" />
                                {t("chat.reconnecting")}
                            </p>
                        ) : null}

                        <div className="h-96">
                            <MessageScrollerProvider autoScroll defaultScrollPosition="end">
                                <MessageScroller>
                                    <MessageScrollerViewport aria-label={t("chat.conversationLabel")}>
                                        <MessageScrollerContent className="gap-3 p-4">
                                            {messages.length === 0 ? (
                                                <p className="m-auto text-sm text-muted-foreground">
                                                    {readOnly ? t("chat.noMessagesClosed") : t("chat.noMessages")}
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
                            {t("chat.readOnly")}
                        </p>
                    ) : (
                        <form onSubmit={(event) => void submit(event)} className="flex items-end gap-2">
                            <div className="flex-1 space-y-1">
                                <Textarea
                                    value={draft}
                                    onChange={(event) => setDraft(event.target.value)}
                                    onKeyDown={onKeyDown}
                                    placeholder={t("chat.placeholder")}
                                    aria-label={t("chat.messageLabel")}
                                    rows={2}
                                    disabled={sending}
                                    className="max-h-40 resize-none"
                                />
                                {tooLong && (
                                    <p className="text-xs text-destructive">
                                        {t("chat.tooLong", { length: trimmed.length, max: MAX_MESSAGE_LENGTH })}
                                    </p>
                                )}
                            </div>
                            <Button type="submit" disabled={!canSend} aria-label={t("chat.sendLabel")}>
                                {sending ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
                                {t("chat.send")}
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
