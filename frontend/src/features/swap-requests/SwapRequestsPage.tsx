import { useEffect, useRef, useState } from "react";
import { format, isAfter, isBefore, parseISO, startOfToday, type Locale } from "date-fns";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import {
    AlertCircle,
    ArrowLeft,
    ArrowLeftRight,
    CalendarDays,
    CheckCircle2,
    ChevronDown,
    Clock3,
    Home as HomeIcon,
    Inbox,
    Loader2,
    MapPin,
    Send,
    Users,
    UserRound,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import ChatPanel from "@/features/chat/ChatPanel";
import HomeDetailsPage from "@/features/home/HomeDetailsPage";
import { homeImageUrl } from "@/features/home/homeLikesApi";
import PublicProfilePage from "@/features/profile/PublicProfilePage";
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
import "./SwapRequestsPage.css";

type Direction = "sent" | "received";

interface SwapRequestsPageProps {
    onExplore?: () => void;
    onLogout?: () => void;
    onOpenConversation?: (conversationId: number) => void;
}

const STATUS_STYLES: Record<SwapRequestStatus, string> = {
    PENDING: "bg-amber-100 text-amber-800 border-amber-200",
    ACCEPTED: "bg-emerald-100 text-emerald-800 border-emerald-200",
    REJECTED: "bg-red-100 text-red-800 border-red-200",
    CANCELLED: "bg-muted text-muted-foreground",
    COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

function StatusBadge({ status, expired = false, label }: { status: SwapRequestStatus; expired?: boolean; label?: string }) {
    const { t } = useTranslation();
    const knownStatus = status in STATUS_STYLES ? status : "PENDING";
    return (
        <Badge variant="outline" className={cn("rounded-full", STATUS_STYLES[knownStatus])}>
            {label ?? (expired ? t("swaps.status.expired") : t(`swaps.status.${knownStatus}`))}
        </Badge>
    );
}

type SectionKey = "upcoming" | "ongoing" | "awaitingConfirmation" | "completed" | "sent" | "received";

/** CSS modifier for a section, e.g. "awaitingConfirmation" -> "awaiting-confirmation". */
function sectionClass(key: SectionKey): string {
    return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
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

function otherHomeIdFor(request: SwapRequest, direction: Direction): number {
    return direction === "sent" ? request.targetHomeId : request.requesterHomeId;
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
        <div className={cn("swap-request-thumb shrink-0 overflow-hidden rounded-lg bg-muted", className)}>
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
                         onViewHome,
                         cancelling,
                         cancelDisabled,
                         cancelError,
                         sectionKey,
                     }: {
    request: SwapRequest;
    direction: Direction;
    onOpen: () => void;
    onCancel?: (id: number) => Promise<void>;
    onViewHome?: (homeId: number) => void;
    cancelling?: boolean;
    cancelDisabled?: boolean;
    cancelError?: string;
    sectionKey?: SectionKey;
}) {
    const { t } = useTranslation();
    const dateLocale = useDateLocale();
    const { mine, theirs } = homesFor(request, direction);
    const cardClass = sectionKey ? sectionClass(sectionKey) : "request";
    const statusLabel = request.status === "ACCEPTED" && sectionKey ? t(`swaps.sections.${sectionKey}`) : undefined;
    return (
        <div className={`swap-request-card is-${cardClass}`}>
            <button
                type="button"
                onClick={onOpen}
                className="swap-request-card-open w-full text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            >
                <div className="swap-request-card-content flex flex-col gap-4 sm:flex-row sm:items-center">
                    {[{ label: t("swaps.yourHome"), home: mine }, { label: t("swaps.exchangeHome"), home: theirs }].map(({ label, home }) => (
                        <div key={label} className="swap-request-home flex min-w-0 flex-1 items-center gap-3">
                            <HomeThumb home={home} className="size-16" />
                            <div className="swap-request-home-copy min-w-0 space-y-1">
                                <span className="swap-request-home-label text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
                                <p className="swap-request-home-title">{home?.title ?? t("swaps.home")}</p>
                                <p className="swap-request-home-location flex items-center gap-1 text-xs text-muted-foreground">
                                    <MapPin className="size-3" />{home?.city}{home?.county ? `, ${home.county}` : ""}
                                </p>
                            </div>
                        </div>
                    ))}
                    <div className="swap-request-meta flex shrink-0 flex-col items-start gap-2 sm:items-end">
                        <StatusBadge status={request.status} expired={isExpiredPending(request)} label={statusLabel} />
                        <span className="swap-request-date flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarDays className="size-3" />{formatPeriod(request, t("common.dateFormats.monthDay"), dateLocale)}
                        </span>
                        <span className="swap-request-guests flex items-center gap-1 text-xs text-muted-foreground">
                            <Users className="size-3" />
                            {direction === "received"
                                ? t("swaps.incomingGuests", { count: request.guestCount ?? 1 })
                                : t("swaps.guests", { count: request.guestCount ?? 1 })}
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
            {request.status === "CANCELLED" && onViewHome && (
                <div className="mt-3 flex justify-end">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onViewHome(otherHomeIdFor(request, direction))}
                    >
                        <HomeIcon className="mr-2 size-4" />
                        {t("swaps.viewHome")}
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

function HomeDetailCard({
    label,
    home,
    onViewProfile,
}: {
    label: string;
    home?: SwapHome;
    onViewProfile?: (userId: number) => void;
}) {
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
                {home && onViewProfile && (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => onViewProfile(home.ownerId)}
                    >
                        <UserRound className="mr-2 size-4" />
                        {t("profile.publicProfile.viewProfile")}
                    </Button>
                )}
            </CardContent>
        </Card>
    );
}

function RequestDetails({
                            requestId,
                            direction,
                            onBack,
                            onViewHome,
                            onViewProfile,
                        }: {
    requestId: number;
    direction: Direction;
    onBack: () => void;
    onViewHome?: (homeId: number) => void;
    onViewProfile: (userId: number) => void;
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
        <main className="swap-request-detail-page mx-auto max-w-4xl space-y-6 px-6 py-8">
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
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                            <p className="flex items-center gap-2">
                                <CalendarDays className="size-4" />
                                {format(parseISO(request.startDate), t("common.dateFormats.longWeekdayMonthDay"), { locale: dateLocale })} –{" "}
                                {format(parseISO(request.endDate), t("common.dateFormats.longWeekdayMonthDayYear"), { locale: dateLocale })} · {t("swaps.sevenDays")}
                            </p>
                            <p className="flex items-center gap-1.5">
                                <Users className="size-4" />
                                {direction === "received"
                                    ? t("swaps.incomingGuests", { count: request.guestCount ?? 1 })
                                    : t("swaps.guests", { count: request.guestCount ?? 1 })}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col items-stretch gap-4 sm:flex-row">
                        <HomeDetailCard label={t("swaps.yourHome")} home={homes.mine} />
                        <ArrowLeftRight className="size-5 shrink-0 self-center text-muted-foreground" />
                        <HomeDetailCard
                            label={t("swaps.theirHome")}
                            home={homes.theirs}
                            onViewProfile={onViewProfile}
                        />
                    </div>

                    {request.status === "CANCELLED" && onViewHome && (
                        <div className="flex flex-wrap gap-3">
                            <Button
                                variant="outline"
                                onClick={() => onViewHome(otherHomeIdFor(request, direction))}
                            >
                                <HomeIcon className="mr-2 size-4" />
                                {t("swaps.viewHome")}
                            </Button>
                        </div>
                    )}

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

export default function SwapRequestsPage({ onExplore, onLogout, onOpenConversation }: SwapRequestsPageProps) {
    const { t } = useTranslation();
    const [sent, setSent] = useState<SwapRequest[]>([]);
    const [received, setReceived] = useState<SwapRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useLocalizedMessage();
    const [reloadKey, setReloadKey] = useState(0);
    const [tab, setTab] = useState<Direction>("sent");
    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
    const [openRequestId, setOpenRequestId] = useState<number | null>(null);
    const [viewingHomeId, setViewingHomeId] = useState<number | null>(null);
    const [publicProfileUserId, setPublicProfileUserId] = useState<number | null>(null);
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

    if (viewingHomeId !== null) {
        return (
            <HomeDetailsPage
                homeId={viewingHomeId}
                isOwner={false}
                backLabel={t("swaps.backToList")}
                onBack={() => {
                    setViewingHomeId(null);
                    setReloadKey((value) => value + 1);
                }}
                onLogout={onLogout}
                onOpenConversation={onOpenConversation}
            />
        );
    }

    if (publicProfileUserId !== null) {
        return (
            <PublicProfilePage
                userId={publicProfileUserId}
                onBack={() => setPublicProfileUserId(null)}
                onLogout={onLogout}
            />
        );
    }

    if (openRequestId != null) {
        return (
            <RequestDetails
                requestId={openRequestId}
                direction={tab}
                onBack={() => {
                    setOpenRequestId(null);
                    setReloadKey((value) => value + 1);
                }}
                onViewHome={setViewingHomeId}
                onViewProfile={setPublicProfileUserId}
            />
        );
    }

    const entries = [
        ...sent.map((request) => ({ request, direction: "sent" as const })),
        ...received.map((request) => ({ request, direction: "received" as const })),
    ];
    const today = startOfToday();
    const sections = [
        { key: "upcoming", icon: CalendarDays, items: entries.filter(({ request }) => request.status === "ACCEPTED" && !request.completionEligible && isAfter(parseISO(request.startDate), today)) },
        { key: "ongoing", icon: Clock3, items: entries.filter(({ request }) => request.status === "ACCEPTED" && !request.completionEligible && !isAfter(parseISO(request.startDate), today)) },
        { key: "awaitingConfirmation", icon: Inbox, items: entries.filter(({ request }) => request.completionEligible) },
        { key: "completed", icon: CheckCircle2, items: entries.filter(({ request }) => request.status === "COMPLETED") },
        { key: "sent", icon: Send, items: entries.filter(({ request, direction }) => request.status !== "ACCEPTED" && request.status !== "COMPLETED" && direction === "sent") },
        { key: "received", icon: Inbox, items: entries.filter(({ request, direction }) => request.status !== "ACCEPTED" && request.status !== "COMPLETED" && direction === "received") },
    ] as const;

    return (
        <main className="swap-requests-page mx-auto max-w-5xl space-y-6 px-6 py-8">
            <header className="swap-requests-header">
                <span className="swap-requests-header-icon"><ArrowLeftRight className="size-5" /></span>
                <div>
                    <h1>{t("nav.swapRequests")}</h1>
                    <p>{t("swaps.subtitle")}</p>
                </div>
            </header>

            {loading ? (
                <div className="swap-requests-loading flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    {t("swaps.loadingList")}
                </div>
            ) : error ? (
                <div className="swap-requests-error-wrap space-y-3">
                    <div role="alert" className="swap-requests-error flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-destructive">
                        <AlertCircle className="size-5" />
                        {error}
                    </div>
                    <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
                        {t("swaps.tryAgain")}
                    </Button>
                </div>
            ) : (
                entries.length === 0 ? (
                    <div className="swap-requests-empty rounded-2xl border border-dashed p-10 text-center">
                        <span className="swap-requests-empty-icon"><ArrowLeftRight className="size-6" /></span>
                        <p className="font-semibold">{t("swaps.emptyTitle")}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{t("swaps.emptyDescription")}</p>
                        {onExplore && <Button className="swap-requests-explore-button mt-4 rounded-full" onClick={onExplore}>{t("nav.explore")}</Button>}
                    </div>
                ) : sections.map(({ key, icon: Icon, items }) => (
                    <Collapsible
                        key={key}
                        asChild
                        open={expandedSections[key] ?? false}
                        onOpenChange={(open) => setExpandedSections((sections) => ({ ...sections, [key]: open }))}
                    >
                        <section className={`swap-requests-section is-${sectionClass(key)}`}>
                            <h2 className="swap-requests-section-heading">
                                <CollapsibleTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        className="swap-requests-section-trigger"
                                        aria-label={t("swaps.sectionToggle", { title: t(`swaps.sections.${key}`), count: items.length })}
                                    >
                                        <span className="swap-requests-section-icon">
                                            <Icon aria-hidden="true" />
                                        </span>
                                        <span>{t(`swaps.sections.${key}`)}</span>
                                        <ChevronDown aria-hidden="true" className="swap-requests-section-chevron size-4" />
                                        <span className="swap-requests-section-count">{items.length}</span>
                                    </Button>
                                </CollapsibleTrigger>
                            </h2>
                            <CollapsibleContent>
                                {items.length === 0 ? (
                                    <div className="swap-requests-section-empty">
                                        <span className="swap-requests-section-empty-icon">
                                            <Icon aria-hidden="true" />
                                        </span>
                                        <p>{t(`swaps.sectionEmpty.${key}`)}</p>
                                        {key === "sent" && onExplore && (
                                            <Button className="swap-requests-explore-button rounded-full" onClick={onExplore}>{t("nav.explore")}</Button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {items.map(({ request, direction }) => (
                                            <RequestCard key={`${direction}-${request.id}`} request={request} direction={direction} sectionKey={key}
                                                onOpen={() => { setTab(direction); setOpenRequestId(request.id); }}
                                                onCancel={direction === "sent" && request.status === "PENDING" ? cancelSentRequest : undefined}
                                                onViewHome={request.status === "CANCELLED" ? setViewingHomeId : undefined}
                                                cancelling={cancellingId === request.id}
                                                cancelDisabled={cancellingId !== null}
                                                cancelError={cancelErrors[request.id]?.()} />
                                        ))}
                                    </div>
                                )}
                            </CollapsibleContent>
                        </section>
                    </Collapsible>
                ))
            )}
        </main>
    );
}
