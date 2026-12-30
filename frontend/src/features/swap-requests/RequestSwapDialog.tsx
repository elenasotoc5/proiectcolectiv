import { useEffect, useMemo, useState } from "react";
import { addDays, format, startOfDay } from "date-fns";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import { AlertCircle, ArrowLeftRight, CheckCircle2, Home as HomeIcon, Loader2, MapPin, Minus, Plus, Users } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { USER_KEY } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { useDateLocale } from "@/i18n/useDateLocale";
import "./RequestSwapDialog.css";
import {
    EMAIL_VERIFICATION_REQUIRED,
    SWAP_DAYS,
    coversSwap,
    createSwapRequest,
    getHomeAvailability,
    getMyHomes,
    resendVerificationEmail,
    toIsoDate,
    type AvailabilityPeriod,
    type SwapHome,
    type SwapRequest,
} from "./swapRequestsApi";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";
import { errorMessageProducer, LocalizedApiError } from "@/i18n/apiErrors";

interface RequestSwapDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    targetHome: SwapHome;
    onSent?: (request: SwapRequest) => void;
}

function HomeSummary({ label, home }: { label: string; home?: SwapHome }) {
    const { t } = useTranslation();
    return (
        <div className="flex-1 min-w-0 rounded-xl border bg-card p-3 text-sm">
            <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</span>
            <p className="font-semibold truncate">{home?.title ?? t("swaps.dialog.chooseHome")}</p>
            {home && (
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="size-3" />
                    {home.city}
                    {home.county ? `, ${home.county}` : ""}
                </p>
            )}
        </div>
    );
}

/** The signed-in user's email, as saved at login. */
function storedUserEmail(): string | null {
    try {
        const user: unknown = JSON.parse(localStorage.getItem(USER_KEY) ?? "null");
        if (user && typeof user === "object" && "email" in user && typeof user.email === "string") {
            return user.email;
        }
    } catch {
        // Ignore invalid stored user data.
    }
    return null;
}

type ResendState = { status: "idle" | "sending" | "sent" | "noEmail" } | { status: "error"; message: () => string };

export default function RequestSwapDialog({ open, onOpenChange, targetHome, onSent }: RequestSwapDialogProps) {
    const { t } = useTranslation();
    const dateLocale = useDateLocale();
    const [myHomes, setMyHomes] = useState<SwapHome[]>([]);
    const [myHomeId, setMyHomeId] = useState<number | null>(null);
    const [targetAvailability, setTargetAvailability] = useState<AvailabilityPeriod[]>([]);
    const [myAvailability, setMyAvailability] = useState<AvailabilityPeriod[]>([]);
    const [startDate, setStartDate] = useState<Date | undefined>();
    const [guestCount, setGuestCount] = useState(1);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useLocalizedMessage();
    const [emailVerificationRequired, setEmailVerificationRequired] = useState(false);
    const [resend, setResend] = useState<ResendState>({ status: "idle" });
    const [sent, setSent] = useState(false);

    // Reload the user's homes and the target home's availability every time the dialog opens.
    useEffect(() => {
        if (!open) return;
        const controller = new AbortController();
        setLoading(true);
        setError(null);
        setEmailVerificationRequired(false);
        setResend({ status: "idle" });
        setSent(false);
        setStartDate(undefined);
        setGuestCount(1);

        Promise.all([getMyHomes(controller.signal), getHomeAvailability(targetHome.id, controller.signal)])
            .then(([homes, availability]) => {
                const eligible = homes.filter((h) => h.id !== targetHome.id);
                setMyHomes(eligible);
                setMyHomeId(eligible.length === 1 ? eligible[0].id : null);
                setTargetAvailability(availability);
            })
            .catch((err) => {
                if (!controller.signal.aborted) setError(errorMessageProducer(err, () => i18n.t("swaps.dialog.loadDataFailed")));
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });

        return () => controller.abort();
    }, [open, targetHome.id, setError]);

    useEffect(() => {
        setStartDate(undefined);
        if (myHomeId == null) {
            setMyAvailability([]);
            return;
        }
        const controller = new AbortController();
        getHomeAvailability(myHomeId, controller.signal)
            .then(setMyAvailability)
            .catch((err) => {
                if (!controller.signal.aborted) setError(errorMessageProducer(err, () => i18n.t("swaps.api.loadAvailabilityFailed")));
            });
        return () => controller.abort();
    }, [myHomeId, setError]);

    const today = useMemo(() => startOfDay(new Date()), []);
    const myHome = myHomes.find((h) => h.id === myHomeId);
    const isValidStart = (date: Date) =>
        date >= today && coversSwap(targetAvailability, date) && coversSwap(myAvailability, date);
    // First possible start within a year; the calendar opens on its month.
    const firstValidStart = useMemo(() => {
        for (let d = today; d <= addDays(today, 365); d = addDays(d, 1)) {
            if (coversSwap(targetAvailability, d) && coversSwap(myAvailability, d)) return d;
        }
        return undefined;
    }, [today, targetAvailability, myAvailability]);

    const endDate = startDate ? addDays(startDate, SWAP_DAYS - 1) : undefined;
    const maxGuests = Math.max(1, targetHome.guestCapacity ?? 1);
    const isValidGuestCount = Number.isInteger(guestCount) && guestCount >= 1 && guestCount <= maxGuests;
    const canSubmit = Boolean(myHome && startDate && isValidStart(startDate) && isValidGuestCount) && !submitting;

    const handleResendVerification = async () => {
        const email = storedUserEmail();
        if (!email) {
            setResend({ status: "noEmail" });
            return;
        }
        setResend({ status: "sending" });
        try {
            await resendVerificationEmail(email);
            setResend({ status: "sent" });
        } catch (err) {
            setResend({
                status: "error",
                message: errorMessageProducer(err, () => i18n.t("swaps.verification.resendFailed")),
            });
        }
    };

    const handleSubmit = async () => {
        if (!myHome || !startDate) return;
        setSubmitting(true);
        setEmailVerificationRequired(false);
        setError(null);
        try {
            const created = await createSwapRequest({
                requesterHomeId: myHome.id,
                targetHomeId: targetHome.id,
                startDate: toIsoDate(startDate),
                guestCount,
            });
            setSent(true);
            onSent?.(created);
        } catch (err) {
            if (err instanceof LocalizedApiError && err.code === EMAIL_VERIFICATION_REQUIRED) {
                setEmailVerificationRequired(true);
            } else {
                setError(errorMessageProducer(err, () => i18n.t("swaps.api.sendFailed")));
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="swap-request-dialog-content sm:max-w-xl">
                <DialogHeader className="swap-request-dialog-header">
                    <DialogTitle className="swap-request-dialog-title">{t("swaps.dialog.title")}</DialogTitle>
                    <DialogDescription>
                        {t("swaps.dialog.description", { days: SWAP_DAYS, title: targetHome.title })}
                    </DialogDescription>
                </DialogHeader>

                {sent ? (
                    <div className="flex flex-col items-center gap-3 py-6 text-center">
                        <CheckCircle2 className="size-10 text-primary" />
                        <p className="font-semibold">{t("swaps.dialog.sentTitle")}</p>
                        <p className="text-sm text-muted-foreground">
                            {myHome?.title} ⇄ {targetHome.title}
                            {startDate && endDate && `, ${format(startDate, t("common.dateFormats.monthDay"), { locale: dateLocale })} – ${format(endDate, "PP", { locale: dateLocale })}`}
                            {` · ${t("swaps.guests", { count: guestCount })}`}.{" "}
                            {t("swaps.dialog.sentDescription")}
                        </p>
                        <Button className="mt-2 rounded-full" onClick={() => onOpenChange(false)}>
                            {t("swaps.dialog.done")}
                        </Button>
                    </div>
                ) : loading ? (
                    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                        <Loader2 className="size-4 animate-spin" />
                        {t("swaps.dialog.loading")}
                    </div>
                ) : myHomes.length === 0 ? (
                    <div className="flex items-center gap-3 rounded-xl border p-4 text-sm text-muted-foreground">
                        <HomeIcon className="size-5 shrink-0" />
                        {t("swaps.dialog.needHome")}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {myHomes.length > 1 && (
                            <div className="space-y-2">
                                <p className="text-sm font-medium">{t("swaps.dialog.whichHome")}</p>
                                <div className="grid gap-2 sm:grid-cols-2">
                                    {myHomes.map((h) => (
                                        <button
                                            key={h.id}
                                            type="button"
                                            onClick={() => setMyHomeId(h.id)}
                                            className={cn(
                                                "swap-request-choice rounded-xl border p-3 text-left text-sm transition-colors",
                                                h.id === myHomeId ? "border-primary bg-primary/5" : "hover:bg-muted",
                                            )}
                                        >
                                            <span className="font-semibold block truncate">{h.title}</span>
                                            <span className="text-xs text-muted-foreground">{h.city}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {myHome && (
                            <div className="space-y-2">
                                <p className="text-sm font-medium">{t("swaps.dialog.chooseFirstDay")}</p>
                                {firstValidStart ? (
                                    <div className="swap-request-calendar flex justify-center rounded-xl border">
                                        <Calendar
                                            key={firstValidStart.getTime()}
                                            defaultMonth={firstValidStart}
                                            mode="single"
                                            locale={dateLocale}
                                            selected={startDate}
                                            onSelect={setStartDate}
                                            disabled={(date) => !isValidStart(date)}
                                            modifiers={startDate && endDate ? { swap: { from: startDate, to: endDate } } : undefined}
                                            modifiersClassNames={{ swap: "bg-primary/10 rounded-md" }}
                                        />
                                    </div>
                                ) : (
                                    <p className="rounded-xl border p-4 text-sm text-muted-foreground">
                                        {t("swaps.dialog.noPeriod", { days: SWAP_DAYS })}
                                    </p>
                                )}
                            </div>
                        )}

                        <div className="swap-request-guests flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
                            <div className="min-w-0">
                                <p className="flex items-center gap-1.5 text-sm font-medium">
                                    <Users className="size-4 text-primary" />
                                    {t("swaps.dialog.guestCount")}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {t("swaps.dialog.maxGuests", { count: maxGuests })}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-lg"
                                    aria-label={t("swaps.dialog.decreaseGuests")}
                                    disabled={guestCount <= 1 || submitting}
                                    onClick={() => setGuestCount((value) => Math.max(1, value - 1))}
                                >
                                    <Minus className="size-4" />
                                </Button>
                                <span
                                    data-testid="guest-count-value"
                                    aria-live="polite"
                                    className="min-w-8 text-center text-sm font-semibold tabular-nums"
                                >
                                    {guestCount}
                                </span>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon-lg"
                                    aria-label={t("swaps.dialog.increaseGuests")}
                                    disabled={guestCount >= maxGuests || submitting}
                                    onClick={() => setGuestCount((value) => Math.min(maxGuests, value + 1))}
                                >
                                    <Plus className="size-4" />
                                </Button>
                            </div>
                        </div>

                        <div className="swap-request-summaries flex items-stretch gap-2">
                            <HomeSummary label={t("swaps.dialog.youOffer")} home={myHome} />
                            <ArrowLeftRight className="size-4 self-center shrink-0 text-muted-foreground" />
                            <HomeSummary label={t("swaps.dialog.youStayAt")} home={targetHome} />
                        </div>
                        <p className="swap-request-selected-period text-sm text-center">
                            {startDate && endDate
                                ? `${format(startDate, t("common.dateFormats.weekdayMonthDay"), { locale: dateLocale })} – ${format(endDate, t("common.dateFormats.weekdayMonthDayYear"), { locale: dateLocale })}`
                                : t("swaps.dialog.noPeriodSelected")}
                        </p>
                    </div>
                )}

                {error && (
                    <div
                        role="alert"
                        className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                    >
                        <AlertCircle className="size-4 shrink-0" />
                        {error}
                    </div>
                )}

                {emailVerificationRequired && (
                    <div
                        role="alert"
                        className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm"
                    >
                        <p className="font-medium">{t("swaps.verification.title")}</p>
                        <p className="text-muted-foreground">
                            {t("swaps.verification.description")}
                        </p>

                        {resend.status === "sent" && (
                            <p className="text-sm text-emerald-700 dark:text-emerald-400">
                                {t("swaps.verification.resent")}
                            </p>
                        )}
                        {resend.status === "error" && <p className="text-sm text-destructive">{resend.message()}</p>}
                        {resend.status === "noEmail" && (
                            <p className="text-sm text-destructive">{t("swaps.verification.noEmail")}</p>
                        )}

                        <div className="flex flex-wrap gap-2">
                            <Button
                                variant="outline"
                                onClick={() => void handleResendVerification()}
                                disabled={resend.status === "sending"}
                            >
                                {resend.status === "sending" && <Loader2 className="mr-2 size-4 animate-spin" />}
                                {t("swaps.verification.resend")}
                            </Button>
                            <Button variant="outline" onClick={() => void handleSubmit()} disabled={submitting}>
                                {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                                {t("swaps.verification.retry")}
                            </Button>
                        </div>
                    </div>
                )}

                {!sent && !loading && myHomes.length > 0 && (
                    <DialogFooter className="swap-request-dialog-footer">
                        <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
                            {t("common.cancel")}
                        </Button>
                        <Button onClick={handleSubmit} disabled={!canSubmit}>
                            {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                            {t("swaps.dialog.send")}
                        </Button>
                    </DialogFooter>
                )}
            </DialogContent>
        </Dialog>
    );
}
