import { useEffect, useRef, useState } from "react";
import { format, isAfter, isBefore, parseISO, startOfToday, type Locale } from "date-fns";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import {
    AlertCircle,
    ArrowLeft,
    ArrowLeftRight,
    CalendarDays,
    Home as HomeIcon,
    Loader2,
    MapPin,
    Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import ChatPanel from "@/features/chat/ChatPanel";
import { homeImageUrl } from "@/features/home/homeLikesApi";
import { cn } from "@/lib/utils";
import { useHomeLabels } from "@/features/home/homeLabels";
import { useDateLocale } from "@/i18n/useDateLocale";
import {
    acceptSwapRequest,
    cancelSwapRequest,
    confirmSwapCompletion,
    rejectSwapRequest,
    getReceivedSwapRequests,
    getSentSwapRequests,
    getSwapRequest,
    type SwapHome,
    type SwapRequest,
    type SwapRequestStatus,
} from "./swapRequestsApi";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";
import { errorMessageProducer } from "@/i18n/apiErrors";

type Direction = "sent" | "received";

interface SwapRequestsPageProps {
    onExplore?: () => void;
}

const STATUS_STYLES: Record<SwapRequestStatus, string> = {
    PENDING: "bg-amber-100 text-amber-800 border-amber-200",
    ACCEPTED: "bg-emerald-100 text-emerald-800 border-emerald-200",
    REJECTED: "bg-red-100 text-red-800 border-red-200",
    CANCELLED: "bg-muted text-muted-foreground",
    COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

function StatusBadge({ status, expired = false }: { status: SwapRequestStatus; expired?: boolean }) {
    const { t } = useTranslation();
    const knownStatus = status in STATUS_STYLES ? status : "PENDING";
    return (
        <Badge variant="outline" className={cn("rounded-full", STATUS_STYLES[knownStatus])}>
            {expired ? t("swaps.status.expired") : t(`swaps.status.${knownStatus}`)}
        </Badge>
    );
}

function isExpiredPending(request: SwapRequest, today = startOfToday()): boolean {
    return request.status === "PENDING" && isBefore(parseISO(request.startDate), today);
}

function formatPeriod(request: SwapRequest, monthDayFormat: string, locale: Locale): string {
    return `${format(parseISO(request.startDate), monthDayFormat, { locale })} – ${format(parseISO(request.endDate), "PP", { locale })}`;
}

function homesFor(request: SwapRequest, direction: Direction) {
    return direction === "sent"
        ? { mine: request.requesterHome, theirs: request.targetHome }
        : { mine: request.targetHome, theirs: request.requesterHome };
}

function completionProgress(request: SwapRequest, direction: Direction) {
    const { requesterConfirmedCompletion, targetConfirmedCompletion } = request;
    return direction === "sent"
        ? { mine: requesterConfirmedCompletion, theirs: targetConfirmedCompletion }
        : { mine: targetConfirmedCompletion, theirs: requesterConfirmedCompletion };
}

function CompletionProgress({ mine, theirs }: ReturnType<typeof completionProgress>) {
    const { t } = useTranslation();
    return (
        <p className="text-sm text-muted-foreground">
            {mine ? t("swaps.progress.mineConfirmed") : t("swaps.progress.minePending")}{" "}
            {theirs ? t("swaps.progress.theirsConfirmed") : t("swaps.progress.theirsPending")}
        </p>
    );
}

function HomeThumb({ home, className }: { home?: SwapHome; className?: string }) {
    const { t } = useTranslation();
    const src = homeImageUrl(home?.primaryPhotoUrl);
    return (
        <div className={cn("shrink-0 overflow-hidden rounded-lg bg-muted", className)}>
            {src ? (
                <img src={src} alt={home?.title ?? t("swaps.home")} className="size-full object-cover" />
            ) : (
                <div className="flex size-full items-center justify-center text-muted-foreground">
                    <HomeIcon className="size-5" />
                </div>
            )}
        </div>
    );
}

function RequestCard({
                         request,
                         direction,
                         onOpen,
                         onCancel,
                         cancelling,
                         cancelDisabled,
                         cancelError,
                     }: {
    request: SwapRequest;
    direction: Direction;
    onOpen: () => void;
    onCancel?: (id: number) => Promise<void>;
    cancelling?: boolean;
    cancelDisabled?: boolean;
    cancelError?: string;
}) {
    const { t } = useTranslation();
    const dateLocale = useDateLocale();
    const { mine, theirs } = homesFor(request, direction);
    return (
        <div className="rounded-2xl border bg-card p-4 shadow-2xs">
            <button
                type="button"
                onClick={onOpen}
                className="w-full text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    {[{ label: t("swaps.yourHome"), home: mine }, { label: t("swaps.exchangeHome"), home: theirs }].map(({ label, home }) => (
                        <div key={label} className="flex min-w-0 flex-1 items-center gap-3">
                            <HomeThumb home={home} className="size-16" />
                            <div className="min-w-0 space-y-1">
                                <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
                                <p className="truncate font-semibold">{home?.title ?? t("swaps.home")}</p>
                                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                    <MapPin className="size-3" />{home?.city}{home?.county ? `, ${home.county}` : ""}
                                </p>
                            </div>
                        </div>
                    ))}
                    <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                        <StatusBadge status={request.status} expired={isExpiredPending(request)} />
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarDays className="size-3" />{formatPeriod(request, t("common.dateFormats.monthDay"), dateLocale)}
                        </span>
                    </div>
                </div>
                {(request.completionEligible || request.status === "COMPLETED") && (
                    <div className="mt-3">
                        <CompletionProgress {...completionProgress(request, direction)} />
                    </div>
                )}
            </button>
            {direction === "sent" && request.status === "PENDING" && onCancel && (
                <div className="mt-3 flex justify-end">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void onCancel(request.id)}
                        disabled={cancelDisabled}
                    >
                        {cancelling && <Loader2 className="mr-2 size-4 animate-spin" />}
                        {t("common.cancel")}
                    </Button>
                </div>
            )}
            {cancelError && (
                <p role="alert" className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                    {cancelError}
                </p>
            )}
        </div>
    );
}

function HomeDetailCard({ label, home }: { label: string; home?: SwapHome }) {
    const { t } = useTranslation();
    const { housingTypeLabel } = useHomeLabels();
    return (
        <Card className="flex-1 rounded-2xl">
            <CardContent className="space-y-3 p-4">
                <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</span>
                <HomeThumb home={home} className="aspect-video w-full" />
                <div className="space-y-1">
                    <p className="font-semibold">{home?.title ?? t("swaps.home")}</p>
                    <p className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="size-3.5" />
                        {home?.city}
                        {home?.county ? `, ${home.county}` : ""}
                    </p>
                    {(home?.housingType || home?.guestCapacity) && (
                        <p className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Users className="size-3.5" />
                            {home?.housingType ? housingTypeLabel(home.housingType) : ""}
                            {home?.guestCapacity ? t("swaps.upToGuests", { count: home.guestCapacity }) : ""}
                        </p>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

function RequestDetails({
                            requestId,
                            direction,
                            onBack,
                        }: {
    requestId: number;
    direction: Direction;
    onBack: () => void;
}) {
    const { t } = useTranslation();
    const dateLocale = useDateLocale();
    const [request, setRequest] = useState<SwapRequest | null>(null);
    const [error, setError] = useLocalizedMessage();
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useLocalizedMessage();
    const [actionError, setActionError] = useLocalizedMessage();

    const submitAction = async (action: () => Promise<SwapRequest>, message: () => string) => {
        if (submitting) return;
        setSubmitting(true);
        setActionError(null);
        setSuccess(null);
        try {
            setRequest(await action());
            setSuccess(message);
        } catch (err) {
            setActionError(errorMessageProducer(err, () => i18n.t("swaps.processFailed")));
        } finally {
            setSubmitting(false);
        }
    };

    const respond = (action: "accept" | "reject") => {
        if (!request || request.status !== "PENDING") return;
        if (action === "accept" && isExpiredPending(request)) return;
        return action === "accept"
            ? submitAction(() => acceptSwapRequest(request.id), () => i18n.t("swaps.confirmed"))
            : submitAction(() => rejectSwapRequest(request.id), () => i18n.t("swaps.rejected"));
    };

    useEffect(() => {
        const controller = new AbortController();
        setRequest(null);
        setError(null);
        getSwapRequest(requestId, controller.signal)
            .then(setRequest)
            .catch((err) => {
                if (!controller.signal.aborted) setError(errorMessageProducer(err, () => i18n.t("swaps.loadRequestFailed")));
            });
        return () => controller.abort();
    }, [requestId, setError]);

    const homes = request ? homesFor(request, direction) : null;
    const progress = request ? completionProgress(request, direction) : null;

    return (
        <main className="mx-auto max-w-4xl space-y-6 px-6 py-8">
            <Button variant="outline" onClick={onBack} className="rounded-full">
                <ArrowLeft className="mr-2 size-4" />
                {t("swaps.backToList")}
            </Button>

            {error ? (
                <div role="alert" className="flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-destructive">
                    <AlertCircle className="size-5" />
                    {error}
                </div>
            ) : !request || !homes || !progress ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    {t("swaps.loadingRequest")}
                </div>
            ) : (
                <>
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={request.status} expired={isExpiredPending(request)} />
                            <span className="text-xs text-muted-foreground">
                                {direction === "sent" ? t("swaps.sentByYou") : t("swaps.received")}
                                {request.createdAt ? t("swaps.onDate", { date: format(parseISO(request.createdAt), "PP", { locale: dateLocale }) }) : ""}
                            </span>
                        </div>
                        <h1 className="text-3xl font-bold tracking-tight">{t("swaps.requestTitle")}</h1>
                        <p className="flex items-center gap-2 text-muted-foreground">
                            <CalendarDays className="size-4" />
                            {format(parseISO(request.startDate), t("common.dateFormats.longWeekdayMonthDay"), { locale: dateLocale })} –{" "}
                            {format(parseISO(request.endDate), t("common.dateFormats.longWeekdayMonthDayYear"), { locale: dateLocale })} · {t("swaps.sevenDays")}
                        </p>
                    </div>

                    <div className="flex flex-col items-stretch gap-4 sm:flex-row">
                        <HomeDetailCard label={t("swaps.yourHome")} home={homes.mine} />
                        <ArrowLeftRight className="size-5 shrink-0 self-center text-muted-foreground" />
                        <HomeDetailCard label={t("swaps.theirHome")} home={homes.theirs} />
                    </div>

                    {request.status === "PENDING" && (
                        <p className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
                            {isExpiredPending(request)
                                ? t("swaps.expiredNotice")
                                : direction === "sent"
                                ? t("swaps.waitingForOwner")
                                : t("swaps.waitingForYou")}
                        </p>
                    )}
                    {direction === "received" && request.status === "PENDING" && !isExpiredPending(request) && (
                        <div className="flex flex-wrap gap-3">
                            <Button onClick={() => void respond("accept")} disabled={submitting}>
                                {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                                {t("swaps.accept")}
                            </Button>
                            <Button variant="destructive" onClick={() => void respond("reject")} disabled={submitting}>
                                {t("swaps.reject")}
                            </Button>
                        </div>
                    )}
                    {(request.status === "ACCEPTED" || request.status === "COMPLETED") && (
                        <section className="space-y-3 rounded-xl border bg-muted/40 p-4">
                            <h2 className="font-semibold">{t("swaps.completionTitle")}</h2>
                            <CompletionProgress {...progress} />
                            {request.status === "ACCEPTED" && (
                                request.completionEligible ? (
                                    !progress.mine && (
                                        <Button
                                            disabled={submitting}
                                            onClick={() => void submitAction(
                                                () => confirmSwapCompletion(request.id), () => i18n.t("swaps.completionConfirmed"),
                                            )}
                                        >
                                            {t("swaps.confirmCompletion")}
                                        </Button>
                                    )
                                ) : <p className="text-sm text-muted-foreground">{t("swaps.confirmAfterEnd")}</p>
                            )}
                        </section>
                    )}
                    {actionError && (
                        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                            {actionError}
                        </p>
                    )}
                    {success && (
                        <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700">
                            {success}
                        </p>
                    )}

                    <ChatPanel
                        key={request.id}
                        swapRequestId={request.id}
                        closed={request.status === "REJECTED" || request.status === "CANCELLED"}
                    />
                </>
            )}
        </main>
    );
}

export default function SwapRequestsPage({ onExplore }: SwapRequestsPageProps) {
    const { t } = useTranslation();
    const [sent, setSent] = useState<SwapRequest[]>([]);
    const [received, setReceived] = useState<SwapRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useLocalizedMessage();
    const [reloadKey, setReloadKey] = useState(0);
    const [tab, setTab] = useState<Direction>("sent");
    const [openRequestId, setOpenRequestId] = useState<number | null>(null);
    const [cancellingId, setCancellingId] = useState<number | null>(null);
    const [cancelErrors, setCancelErrors] = useState<Record<number, (() => string) | undefined>>({});
    const cancellationLock = useRef<number | null>(null);

    const cancelSentRequest = async (id: number) => {
        if (cancellationLock.current !== null) return;
        cancellationLock.current = id;
        setCancellingId(id);
        setCancelErrors((errors) => ({ ...errors, [id]: undefined }));
        try {
            const updated = await cancelSwapRequest(id);
            setSent((requests) => requests.map((request) => request.id === id ? updated : request));
        } catch (err) {
            setCancelErrors((errors) => ({
                ...errors,
                [id]: errorMessageProducer(err, () => i18n.t("swaps.api.cancelFailed")),
            }));
        } finally {
            cancellationLock.current = null;
            setCancellingId(null);
        }
    };

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);
        Promise.all([getSentSwapRequests(controller.signal), getReceivedSwapRequests(controller.signal)])
            .then(([sentData, receivedData]) => {
                setSent(sentData);
                setReceived(receivedData);
            })
            .catch((err) => {
                if (!controller.signal.aborted) setError(errorMessageProducer(err, () => i18n.t("swaps.loadListFailed")));
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [reloadKey, setError]);

    if (openRequestId != null) {
        return (
            <RequestDetails
                requestId={openRequestId}
                direction={tab}
                onBack={() => {
                    setOpenRequestId(null);
                    setReloadKey((value) => value + 1);
                }}
            />
        );
    }

    const entries = [
        ...sent.map((request) => ({ request, direction: "sent" as const })),
        ...received.map((request) => ({ request, direction: "received" as const })),
    ];
    const today = startOfToday();
    const sections = [
        { key: "upcoming", items: entries.filter(({ request }) => request.status === "ACCEPTED" && !request.completionEligible && isAfter(parseISO(request.startDate), today)) },
        { key: "ongoing", items: entries.filter(({ request }) => request.status === "ACCEPTED" && !request.completionEligible && !isAfter(parseISO(request.startDate), today)) },
        { key: "awaitingConfirmation", items: entries.filter(({ request }) => request.completionEligible) },
        { key: "completed", items: entries.filter(({ request }) => request.status === "COMPLETED") },
        { key: "sent", items: entries.filter(({ request, direction }) => request.status !== "ACCEPTED" && request.status !== "COMPLETED" && direction === "sent") },
        { key: "received", items: entries.filter(({ request, direction }) => request.status !== "ACCEPTED" && request.status !== "COMPLETED" && direction === "received") },
    ] as const;

    return (
        <main className="mx-auto max-w-4xl space-y-6 px-6 py-8">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">{t("nav.swapRequests")}</h1>
                <p className="mt-1 text-sm text-muted-foreground">{t("swaps.subtitle")}</p>
            </div>

            {loading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    {t("swaps.loadingList")}
                </div>
            ) : error ? (
                <div className="space-y-3">
                    <div role="alert" className="flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-destructive">
                        <AlertCircle className="size-5" />
                        {error}
                    </div>
                    <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
                        {t("swaps.tryAgain")}
                    </Button>
                </div>
            ) : (
                entries.length === 0 ? (
                    <div className="rounded-2xl border border-dashed p-10 text-center">
                        <p className="font-medium">{t("swaps.emptyTitle")}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{t("swaps.emptyDescription")}</p>
                        {onExplore && <Button className="mt-4 rounded-full" onClick={onExplore}>{t("nav.explore")}</Button>}
                    </div>
                ) : sections.map(({ key, items }) => (
                    <section key={key} className="space-y-3">
                        <h2 className="text-xl font-semibold">{t(`swaps.sections.${key}`)}</h2>
                        {items.length === 0 ? (
                            <div className="space-y-3">
                                <p className="text-sm text-muted-foreground">{t(`swaps.sectionEmpty.${key}`)}</p>
                                {key === "sent" && onExplore && (
                                    <Button className="rounded-full" onClick={onExplore}>{t("nav.explore")}</Button>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {items.map(({ request, direction }) => (
                                    <RequestCard key={`${direction}-${request.id}`} request={request} direction={direction}
                                        onOpen={() => { setTab(direction); setOpenRequestId(request.id); }}
                                        onCancel={direction === "sent" && request.status === "PENDING" ? cancelSentRequest : undefined}
                                        cancelling={cancellingId === request.id}
                                        cancelDisabled={cancellingId !== null}
                                        cancelError={cancelErrors[request.id]?.()} />
                                ))}
                            </div>
                        )}
                    </section>
                ))
            )}
        </main>
    );
}
