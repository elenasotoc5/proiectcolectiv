import { useEffect, useRef, useState } from "react";
import { format, isAfter, isBefore, parseISO, startOfToday } from "date-fns";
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
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import ChatPanel from "@/features/chat/ChatPanel";
import { homeImageUrl } from "@/features/home/homeLikesApi";
import { cn } from "@/lib/utils";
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
import "./SwapRequestsPage.css";

type Direction = "sent" | "received";

interface SwapRequestsPageProps {
    onExplore?: () => void;
}

const STATUS_STYLES: Record<SwapRequestStatus, { label: string; className: string }> = {
    PENDING: { label: "Pending", className: "bg-amber-100 text-amber-800 border-amber-200" },
    ACCEPTED: { label: "Accepted", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
    REJECTED: { label: "Rejected", className: "bg-red-100 text-red-800 border-red-200" },
    CANCELLED: { label: "Cancelled", className: "bg-muted text-muted-foreground" },
    COMPLETED: { label: "Completed", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
};

function StatusBadge({ status, label }: { status: SwapRequestStatus; label?: string }) {
    const style = STATUS_STYLES[status] ?? STATUS_STYLES.PENDING;
    return (
        <Badge variant="outline" className={cn("rounded-full", style.className)}>
            {label ?? style.label}
        </Badge>
    );
}

function isExpiredPending(request: SwapRequest, today = startOfToday()): boolean {
    return request.status === "PENDING" && isBefore(parseISO(request.startDate), today);
}

function formatPeriod(request: SwapRequest): string {
    return `${format(parseISO(request.startDate), "MMM d")} – ${format(parseISO(request.endDate), "MMM d, yyyy")}`;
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
    return (
        <p className="text-sm text-muted-foreground">
            {mine ? "You confirmed." : "Your confirmation is pending."}{" "}
            {theirs ? "The other participant confirmed." : "The other participant’s confirmation is pending."}
        </p>
    );
}

function HomeThumb({ home, className }: { home?: SwapHome; className?: string }) {
    const src = homeImageUrl(home?.primaryPhotoUrl);
    return (
        <div className={cn("swap-request-thumb shrink-0 overflow-hidden rounded-lg bg-muted", className)}>
            {src ? (
                <img src={src} alt={home?.title ?? "Home"} className="size-full object-cover" />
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
                         sectionTitle,
                     }: {
    request: SwapRequest;
    direction: Direction;
    onOpen: () => void;
    onCancel?: (id: number) => Promise<void>;
    cancelling?: boolean;
    cancelDisabled?: boolean;
    cancelError?: string;
    sectionTitle?: string;
}) {
    const { mine, theirs } = homesFor(request, direction);
    const sectionClass = sectionTitle?.toLowerCase().replace(/\s+/g, "-") ?? "request";
    const statusLabel = request.status === "ACCEPTED" ? sectionTitle : isExpiredPending(request) ? "Expired" : undefined;
    return (
        <div className={`swap-request-card is-${sectionClass}`}>
            <button
                type="button"
                onClick={onOpen}
                className="swap-request-card-open w-full text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary"
            >
                <div className="swap-request-card-content flex flex-col gap-4 sm:flex-row sm:items-center">
                    {[{ label: "Your home", home: mine }, { label: "Exchange home", home: theirs }].map(({ label, home }) => (
                        <div key={label} className="swap-request-home flex min-w-0 flex-1 items-center gap-3">
                            <HomeThumb home={home} className="size-16" />
                            <div className="swap-request-home-copy min-w-0 space-y-1">
                                <span className="swap-request-home-label text-[10px] uppercase tracking-wide text-muted-foreground">{label}</span>
                                <p className="swap-request-home-title">{home?.title ?? "Home"}</p>
                                <p className="swap-request-home-location flex items-center gap-1 text-xs text-muted-foreground">
                                    <MapPin className="size-3" />{home?.city}{home?.county ? `, ${home.county}` : ""}
                                </p>
                            </div>
                        </div>
                    ))}
                    <div className="swap-request-meta flex shrink-0 flex-col items-start gap-2 sm:items-end">
                        <StatusBadge status={request.status} label={statusLabel} />
                        <span className="swap-request-date flex items-center gap-1 text-xs text-muted-foreground">
                            <CalendarDays className="size-3" />{formatPeriod(request)}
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
                        Cancel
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
    return (
        <Card className="flex-1 rounded-2xl">
            <CardContent className="space-y-3 p-4">
                <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</span>
                <HomeThumb home={home} className="aspect-video w-full" />
                <div className="space-y-1">
                    <p className="font-semibold">{home?.title ?? "Home"}</p>
                    <p className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="size-3.5" />
                        {home?.city}
                        {home?.county ? `, ${home.county}` : ""}
                    </p>
                    {(home?.housingType || home?.guestCapacity) && (
                        <p className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Users className="size-3.5" />
                            {home?.housingType}
                            {home?.guestCapacity ? ` · up to ${home.guestCapacity} guests` : ""}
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
    const [request, setRequest] = useState<SwapRequest | null>(null);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [success, setSuccess] = useState("");
    const [actionError, setActionError] = useState("");

    const submitAction = async (action: () => Promise<SwapRequest>, message: string) => {
        if (submitting) return;
        setSubmitting(true);
        setActionError("");
        setSuccess("");
        try {
            setRequest(await action());
            setSuccess(message);
        } catch (err) {
            setActionError(err instanceof Error ? err.message : "Could not process swap request");
        } finally {
            setSubmitting(false);
        }
    };

    const respond = (action: "accept" | "reject") => {
        if (!request || request.status !== "PENDING") return;
        if (action === "accept" && isExpiredPending(request)) return;
        return action === "accept"
            ? submitAction(() => acceptSwapRequest(request.id), "Swap confirmed successfully.")
            : submitAction(() => rejectSwapRequest(request.id), "Swap request rejected.");
    };

    useEffect(() => {
        const controller = new AbortController();
        setRequest(null);
        setError("");
        getSwapRequest(requestId, controller.signal)
            .then(setRequest)
            .catch((err) => {
                if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load request");
            });
        return () => controller.abort();
    }, [requestId]);

    const homes = request ? homesFor(request, direction) : null;
    const progress = request ? completionProgress(request, direction) : null;

    return (
        <main className="swap-request-detail-page mx-auto max-w-4xl space-y-6 px-6 py-8">
            <Button variant="outline" onClick={onBack} className="rounded-full">
                <ArrowLeft className="mr-2 size-4" />
                Back to My Swap Requests
            </Button>

            {error ? (
                <div role="alert" className="flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-destructive">
                    <AlertCircle className="size-5" />
                    {error}
                </div>
            ) : !request || !homes || !progress ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Loading request...
                </div>
            ) : (
                <>
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <StatusBadge status={request.status} label={isExpiredPending(request) ? "Expired" : undefined} />
                            <span className="text-xs text-muted-foreground">
                                {direction === "sent" ? "Sent by you" : "Received"}
                                {request.createdAt ? ` on ${format(parseISO(request.createdAt), "MMM d, yyyy")}` : ""}
                            </span>
                        </div>
                        <h1 className="text-3xl font-bold tracking-tight">Swap request</h1>
                        <p className="flex items-center gap-2 text-muted-foreground">
                            <CalendarDays className="size-4" />
                            {format(parseISO(request.startDate), "EEEE, MMM d")} –{" "}
                            {format(parseISO(request.endDate), "EEEE, MMM d, yyyy")} · 7 days
                        </p>
                    </div>

                    <div className="flex flex-col items-stretch gap-4 sm:flex-row">
                        <HomeDetailCard label="Your home" home={homes.mine} />
                        <ArrowLeftRight className="size-5 shrink-0 self-center text-muted-foreground" />
                        <HomeDetailCard label="Their home" home={homes.theirs} />
                    </div>

                    {request.status === "PENDING" && (
                        <p className="rounded-xl border bg-muted/40 p-4 text-sm text-muted-foreground">
                            {isExpiredPending(request)
                                ? "This request has expired because its exchange dates have passed."
                                : direction === "sent"
                                ? "Waiting for the owner to accept or reject this request."
                                : "This request is waiting for your answer."}
                        </p>
                    )}
                    {direction === "received" && request.status === "PENDING" && !isExpiredPending(request) && (
                        <div className="flex flex-wrap gap-3">
                            <Button onClick={() => void respond("accept")} disabled={submitting}>
                                {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                                Accept
                            </Button>
                            <Button variant="destructive" onClick={() => void respond("reject")} disabled={submitting}>
                                Reject
                            </Button>
                        </div>
                    )}
                    {(request.status === "ACCEPTED" || request.status === "COMPLETED") && (
                        <section className="space-y-3 rounded-xl border bg-muted/40 p-4">
                            <h2 className="font-semibold">Swap completion</h2>
                            <CompletionProgress {...progress} />
                            {request.status === "ACCEPTED" && (
                                request.completionEligible ? (
                                    !progress.mine && (
                                        <Button
                                            disabled={submitting}
                                            onClick={() => void submitAction(
                                                () => confirmSwapCompletion(request.id), "Completion confirmed.",
                                            )}
                                        >
                                            Confirm completion
                                        </Button>
                                    )
                                ) : <p className="text-sm text-muted-foreground">You can confirm after the exchange ends.</p>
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
    const [sent, setSent] = useState<SwapRequest[]>([]);
    const [received, setReceived] = useState<SwapRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [reloadKey, setReloadKey] = useState(0);
    const [tab, setTab] = useState<Direction>("sent");
    const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
    const [openRequestId, setOpenRequestId] = useState<number | null>(null);
    const [cancellingId, setCancellingId] = useState<number | null>(null);
    const [cancelErrors, setCancelErrors] = useState<Record<number, string>>({});
    const cancellationLock = useRef<number | null>(null);

    const cancelSentRequest = async (id: number) => {
        if (cancellationLock.current !== null) return;
        cancellationLock.current = id;
        setCancellingId(id);
        setCancelErrors((errors) => ({ ...errors, [id]: "" }));
        try {
            const updated = await cancelSwapRequest(id);
            setSent((requests) => requests.map((request) => request.id === id ? updated : request));
        } catch (err) {
            setCancelErrors((errors) => ({
                ...errors,
                [id]: err instanceof Error ? err.message : "Could not cancel swap request",
            }));
        } finally {
            cancellationLock.current = null;
            setCancellingId(null);
        }
    };

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError("");
        Promise.all([getSentSwapRequests(controller.signal), getReceivedSwapRequests(controller.signal)])
            .then(([sentData, receivedData]) => {
                setSent(sentData);
                setReceived(receivedData);
            })
            .catch((err) => {
                if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load swap requests");
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [reloadKey]);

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
        { title: "Upcoming", icon: CalendarDays, items: entries.filter(({ request }) => request.status === "ACCEPTED" && !request.completionEligible && isAfter(parseISO(request.startDate), today)) },
        { title: "Ongoing", icon: Clock3, items: entries.filter(({ request }) => request.status === "ACCEPTED" && !request.completionEligible && !isAfter(parseISO(request.startDate), today)) },
        { title: "Awaiting confirmation", icon: Inbox, items: entries.filter(({ request }) => request.completionEligible) },
        { title: "Completed", icon: CheckCircle2, items: entries.filter(({ request }) => request.status === "COMPLETED") },
        { title: "Sent", icon: Send, items: entries.filter(({ request, direction }) => request.status !== "ACCEPTED" && request.status !== "COMPLETED" && direction === "sent") },
        { title: "Received", icon: Inbox, items: entries.filter(({ request, direction }) => request.status !== "ACCEPTED" && request.status !== "COMPLETED" && direction === "received") },
    ];

    return (
        <main className="swap-requests-page mx-auto max-w-5xl space-y-6 px-6 py-8">
            <header className="swap-requests-header">
                <span className="swap-requests-header-icon"><ArrowLeftRight className="size-5" /></span>
                <div>
                    <h1>My Swap Requests</h1>
                    <p>Track your upcoming exchanges and exchange history.</p>
                </div>
            </header>

            {loading ? (
                <div className="swap-requests-loading flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Loading swap requests...
                </div>
            ) : error ? (
                <div className="swap-requests-error-wrap space-y-3">
                    <div role="alert" className="swap-requests-error flex items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-destructive">
                        <AlertCircle className="size-5" />
                        {error}
                    </div>
                    <Button variant="outline" onClick={() => setReloadKey((k) => k + 1)}>
                        Try Again
                    </Button>
                </div>
            ) : (
                entries.length === 0 ? (
                    <div className="swap-requests-empty rounded-2xl border border-dashed p-10 text-center">
                        <span className="swap-requests-empty-icon"><ArrowLeftRight className="size-6" /></span>
                        <p className="font-semibold">No swap history yet</p>
                        <p className="mt-1 text-sm text-muted-foreground">Your upcoming and past exchanges will appear here.</p>
                        {onExplore && <Button className="swap-requests-explore-button mt-4 rounded-full" onClick={onExplore}>Explore Homes</Button>}
                    </div>
                ) : sections.map(({ title, icon: Icon, items }) => (
                    <Collapsible
                        key={title}
                        asChild
                        open={expandedSections[title] ?? false}
                        onOpenChange={(open) => setExpandedSections((sections) => ({ ...sections, [title]: open }))}
                    >
                        <section className={`swap-requests-section is-${title.toLowerCase()}`}>
                            <h2 className="swap-requests-section-heading">
                                <CollapsibleTrigger asChild>
                                    <Button
                                        variant="ghost"
                                        className="swap-requests-section-trigger"
                                        aria-label={`${title}, ${items.length} ${items.length === 1 ? "request" : "requests"}`}
                                    >
                                        <span className="swap-requests-section-icon">
                                            <Icon aria-hidden="true" />
                                        </span>
                                        <span>{title}</span>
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
                                        <p>No {title.toLowerCase()} exchanges yet.</p>
                                        {title === "Sent" && onExplore && (
                                            <Button className="swap-requests-explore-button rounded-full" onClick={onExplore}>Explore Homes</Button>
                                        )}
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {items.map(({ request, direction }) => (
                                            <RequestCard key={`${direction}-${request.id}`} request={request} direction={direction} sectionTitle={title}
                                                onOpen={() => { setTab(direction); setOpenRequestId(request.id); }}
                                                onCancel={direction === "sent" && request.status === "PENDING" ? cancelSentRequest : undefined}
                                                cancelling={cancellingId === request.id}
                                                cancelDisabled={cancellingId !== null}
                                                cancelError={cancelErrors[request.id]} />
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
