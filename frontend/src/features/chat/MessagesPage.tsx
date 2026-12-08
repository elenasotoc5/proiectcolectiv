import { useCallback, useEffect, useState } from "react";
import { format, isToday, parseISO } from "date-fns";
import i18n from "i18next";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ChevronRight, MessageCircle, UserRound } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import ChatPanel from "./ChatPanel";
import { listConversations, type Conversation } from "./chatApi";
import { useDateLocale } from "@/i18n/useDateLocale";
import { errorMessageProducer } from "@/i18n/apiErrors";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";

export default function MessagesPage({ initialConversationId }: { initialConversationId: number | null }) {
    const { t } = useTranslation();
    const dateLocale = useDateLocale();
    const [selectedId, setSelectedId] = useState(initialConversationId);
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useLocalizedMessage();
    const [refreshVersion, setRefreshVersion] = useState(0);
    const refresh = useCallback(() => setRefreshVersion((version) => version + 1), []);

    useEffect(() => {
        window.addEventListener("focus", refresh);
        const interval = window.setInterval(() => {
            if (!document.hidden) refresh();
        }, 15_000);
        return () => {
            window.removeEventListener("focus", refresh);
            window.clearInterval(interval);
        };
    }, [refresh]);

    useEffect(() => {
        const controller = new AbortController();
        listConversations(controller.signal)
            .then((loaded) => {
                if (controller.signal.aborted) return;
                setConversations(loaded);
                setError(null);
            })
            .catch((err) => {
                if (controller.signal.aborted) return;
                setError(errorMessageProducer(err, () => i18n.t("chat.loadConversationsFailed")));
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [refreshVersion, setError]);

    return (
        <main className="mx-auto max-w-7xl px-4 pb-8 pt-20 md:px-8 md:pt-8">
            {selectedId !== null ? (
                <section className="min-w-0 space-y-3" aria-label={t("chat.openConversationLabel")}>
                    <Button variant="outline" onClick={() => setSelectedId(null)}>
                        <ArrowLeft className="size-4" />
                        {t("chat.backToConversations")}
                    </Button>
                    <ChatPanel key={selectedId} conversationId={selectedId} onActivity={refresh} />
                </section>
            ) : (
                <section className="mx-auto max-w-xl" aria-labelledby="messages-title">
                    <h1 id="messages-title" className="mb-5 flex items-center gap-3 text-3xl font-bold tracking-tight">
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <MessageCircle aria-hidden="true" className="size-5" />
                        </span>
                        {t("chat.title")}
                    </h1>
                    <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-xs">
                        {loading && <p role="status" className="p-4 text-sm text-muted-foreground">{t("chat.loadingConversations")}</p>}
                        {error && (
                            <div className="space-y-2 p-4">
                                <p role="alert" className="text-sm text-destructive">{error}</p>
                                <Button variant="outline" size="sm" onClick={refresh}>{t("common.retry")}</Button>
                            </div>
                        )}
                        {!loading && !error && conversations.length === 0 && (
                            <p className="p-4 text-sm text-muted-foreground">{t("chat.noConversations")}</p>
                        )}
                        {conversations.length > 0 && (
                            <ul aria-label={t("chat.conversationsLabel")} className="divide-y px-1.5 py-1.5">
                                {conversations.map(({ id, otherUserName, otherUserAvatarUrl, latestMessage }) => {
                                    const lastMessageAt = latestMessage ? parseISO(latestMessage.createdAt) : null;
                                    const initials = otherUserName.trim().split(/\s+/).slice(0, 2)
                                        .map((name) => name.charAt(0).toUpperCase()).join("");

                                    return (
                                        <li key={id} className="py-1 first:pt-0 last:pb-0">
                                            <button
                                                type="button"
                                                onClick={() => setSelectedId(id)}
                                                className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors hover:bg-primary/5 focus-visible:outline focus-visible:outline-inset focus-visible:outline-ring sm:px-3"
                                            >
                                                <Avatar size="lg">
                                                    <AvatarImage src={otherUserAvatarUrl ?? undefined} alt="" />
                                                    <AvatarFallback className="bg-primary/10 font-semibold text-primary">
                                                        {initials || <UserRound className="size-5" />}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-sm font-semibold text-foreground">
                                                        {otherUserName || t("chat.otherParticipant")}
                                                    </span>
                                                    <span className="mt-0.5 block truncate text-sm text-muted-foreground">
                                                        {latestMessage?.content ?? t("chat.noMessagesPreview")}
                                                    </span>
                                                </span>
                                                {latestMessage && lastMessageAt && (
                                                    <time dateTime={latestMessage.createdAt} className="shrink-0 text-xs tabular-nums text-muted-foreground">
                                                        {format(lastMessageAt, isToday(lastMessageAt) ? "HH:mm" : t("common.dateFormats.monthDay"), { locale: dateLocale })}
                                                    </time>
                                                )}
                                                <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" />
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </Card>
                </section>
            )}
        </main>
    );
}
