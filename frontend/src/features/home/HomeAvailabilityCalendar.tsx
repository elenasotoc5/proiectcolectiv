import { useEffect, useMemo, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import { format, isWithinInterval, parseISO, startOfDay, type Locale } from "date-fns";
import { useTranslation } from "react-i18next";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthHeaders } from "@/lib/auth";
import { useDateLocale } from "@/i18n/useDateLocale";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

interface Period {
    startDate: string;
    endDate: string;
}

interface Availability extends Period {
    id: number;
}

interface HomeAvailabilityCalendarProps {
    homeId: number;
    readOnly?: boolean;
}

interface PeriodLoad<T> {
    periods?: T[];
    loading: boolean;
    error?: string;
}

function formatDate(date: string, locale: Locale): string {
    return format(parseISO(date), "PP", { locale });
}

function toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function readErrorMessage(data: unknown, fallback: string): string {
    if (data && typeof data === "object") {
        const record = data as Record<string, unknown>;
        if (typeof record.message === "string") return record.message;
        if (typeof record.detail === "string") return record.detail;
        if (typeof record.error === "string") return record.error;
    }
    return fallback;
}

function dateInPeriods(date: Date, periods: Period[]): boolean {
    return periods.some((period) =>
        isWithinInterval(date, { start: parseISO(period.startDate), end: parseISO(period.endDate) })
    );
}

export default function HomeAvailabilityCalendar(props: HomeAvailabilityCalendarProps) {
    return <HomeAvailabilityCalendarContent key={props.homeId} {...props} />;
}

function HomeAvailabilityCalendarContent({ homeId, readOnly = false }: HomeAvailabilityCalendarProps) {
    const { t } = useTranslation();
    const dateLocale = useDateLocale();
    const baseUrl = `${API_URL}/api/v1/homes/${homeId}/availability`;
    const reservedUrl = `${API_URL}/api/v1/homes/${homeId}/reserved-dates`;
    const [availabilityLoad, setAvailabilityLoad] = useState<PeriodLoad<Availability>>({ loading: true });
    const [reservationLoad, setReservationLoad] = useState<PeriodLoad<Period>>({ loading: true });
    const [refresh, setRefresh] = useState(0);
    const [range, setRange] = useState<DateRange>();
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [selectionError, setSelectionError] = useState("");
    const [actionError, setActionError] = useState("");
    const today = useMemo(() => startOfDay(new Date()), []);
    const availability = availabilityLoad.periods ?? [];
    const reserved = reservationLoad.periods ?? [];

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;

        const loadPeriods = async <T extends Period>(
            url: string,
            label: string,
            setResult: Dispatch<SetStateAction<PeriodLoad<T>>>,
        ) => {
            setResult((current) => ({ periods: current.periods, loading: true }));
            try {
                const response = await fetch(url, { headers: getAuthHeaders(), signal });
                if (!response.ok) {
                    const body = await response.json().catch(() => null);
                    const failure = t("availability.loadFailedWithStatus", { label, status: response.status });
                    const detail = readErrorMessage(body, "");
                    if (!signal.aborted) {
                        setResult({ loading: false, error: detail ? `${failure} ${detail}` : failure });
                    }
                    return;
                }
                const data: unknown = await response.json();
                if (!signal.aborted) {
                    setResult({ periods: Array.isArray(data) ? data as T[] : [], loading: false });
                }
            } catch {
                if (!signal.aborted) setResult({ loading: false, error: t("availability.loadFailed", { label }) });
            }
        };

        void loadPeriods(baseUrl, t("availability.labelAvailability"), setAvailabilityLoad);
        void loadPeriods(reservedUrl, t("availability.labelReserved"), setReservationLoad);
        return () => controller.abort();
    }, [baseUrl, reservedUrl, refresh, t]);

    const addAvailability = async () => {
        setSelectionError("");
        setActionError("");
        if (!range?.from || !range.to) {
            setSelectionError(t("availability.selectBoth"));
            return;
        }
        if (range.to <= range.from) {
            setSelectionError(t("availability.endAfterStart"));
            return;
        }
        for (let date = range.from; date <= range.to; date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) {
            if (dateInPeriods(date, reserved)) {
                setSelectionError(t("availability.includesReserved"));
                return;
            }
        }
        setSaving(true);
        try {
            const response = await fetch(baseUrl, {
                method: "POST",
                headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
                body: JSON.stringify({ startDate: toIsoDate(range.from), endDate: toIsoDate(range.to) }),
            });
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(readErrorMessage(body, t("availability.addFailedWithStatus", { status: response.status })));
            }
            setRange(undefined);
            setRefresh((current) => current + 1);
        } catch (error) {
            setActionError(error instanceof Error ? error.message : t("availability.addFailed"));
        } finally {
            setSaving(false);
        }
    };

    const deleteAvailability = async (id: number) => {
        setActionError("");
        setDeletingId(id);
        try {
            const response = await fetch(`${baseUrl}/${id}`, {
                method: "DELETE",
                headers: getAuthHeaders(),
            });
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(readErrorMessage(body, t("availability.removeFailedWithStatus", { status: response.status })));
            }
            setAvailabilityLoad((current) => ({
                ...current,
                periods: current.periods?.filter((period) => period.id !== id),
            }));
        } catch (error) {
            setActionError(error instanceof Error ? error.message : t("availability.removeFailed"));
        } finally {
            setDeletingId(null);
        }
    };

    const modifiers = {
        available: (date: Date) => dateInPeriods(date, availability),
        reserved: (date: Date) => dateInPeriods(date, reserved),
    };
    const modifiersClassNames = {
        available: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100",
        reserved: "!bg-red-100 !text-red-900 dark:!bg-red-950 dark:!text-red-100",
    };

    return (
        <Card className="mb-6">
            <CardHeader>
                <CardTitle>{t("availability.title")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
                {actionError && (
                    <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                        <AlertCircle className="mt-0.5 size-4 shrink-0" />
                        <span>{actionError}</span>
                    </div>
                )}
                {availabilityLoad.loading && reservationLoad.loading && !availabilityLoad.periods && !reservationLoad.periods ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="size-4 animate-spin" /> {t("availability.loading")}
                    </div>
                ) : (
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(220px,0.65fr)]">
                        <div className="overflow-x-auto space-y-3">
                            {readOnly ? (
                                <Calendar
                                    mode="single"
                                    locale={dateLocale}
                                    numberOfMonths={1}
                                    modifiers={modifiers}
                                    modifiersClassNames={modifiersClassNames}
                                    className="rounded-md border"
                                />
                            ) : (
                                <Calendar
                                    mode="range"
                                    locale={dateLocale}
                                    selected={range}
                                    onSelect={(nextRange) => {
                                        setRange(nextRange);
                                        setSelectionError("");
                                    }}
                                    numberOfMonths={1}
                                    disabled={(date) => date < today || dateInPeriods(date, reserved)}
                                    modifiers={modifiers}
                                    modifiersClassNames={modifiersClassNames}
                                    className="rounded-md border"
                                />
                            )}
                            <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                                <span><span className="mr-1 inline-block size-3 rounded-sm bg-emerald-200 align-middle" />{t("availability.legendAvailable")}</span>
                                <span><span className="mr-1 inline-block size-3 rounded-sm bg-red-200 align-middle" />{t("availability.legendReserved")}</span>
                            </div>
                        </div>
                        <div className="space-y-4">
                            {!readOnly && (
                                <div className="space-y-3">
                                    <p className="text-sm font-medium">{t("availability.selectedDates")}</p>
                                    <p className="text-sm text-muted-foreground">
                                        {range?.from
                                            ? range.to
                                                ? `${format(range.from, "PP", { locale: dateLocale })} - ${format(range.to, "PP", { locale: dateLocale })}`
                                                : t("availability.selectEndDate", { from: format(range.from, "PP", { locale: dateLocale }) })
                                            : t("availability.selectStartAndEnd")}
                                    </p>
                                    {selectionError && <p role="alert" className="text-sm text-destructive">{selectionError}</p>}
                                    <Button type="button" className="w-full" disabled={saving || availabilityLoad.loading || deletingId !== null} onClick={() => void addAvailability()}>
                                        {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                                        {t("availability.add")}
                                    </Button>
                                </div>
                            )}
                            <div className="border-t pt-4">
                                <p className="mb-2 text-sm font-medium">{t("availability.availablePeriods")}</p>
                                {availabilityLoad.error && <p role="alert" className="text-sm text-destructive">{availabilityLoad.error}</p>}
                                {availabilityLoad.loading && <p className="text-sm text-muted-foreground">{t("availability.loadingAvailable")}</p>}
                                {availabilityLoad.periods?.length === 0 && !availabilityLoad.loading && (
                                    <p className="text-sm text-muted-foreground">{t("availability.noneAvailable")}</p>
                                )}
                                {availability.length > 0 && (
                                    <div className="space-y-2">
                                        {[...availability].sort((a, b) => a.startDate.localeCompare(b.startDate)).map((period) => (
                                            <div key={period.id} className="flex items-center justify-between gap-3 rounded-md border p-2.5">
                                                <span className="text-sm">{formatDate(period.startDate, dateLocale)} - {formatDate(period.endDate, dateLocale)}</span>
                                                {!readOnly && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        disabled={deletingId === period.id || saving || availabilityLoad.loading}
                                                        onClick={() => void deleteAvailability(period.id)}
                                                        aria-label={t("availability.removeLabel", { from: formatDate(period.startDate, dateLocale), to: formatDate(period.endDate, dateLocale) })}
                                                    >
                                                        {deletingId === period.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4 text-destructive" />}
                                                    </Button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {(reserved.length > 0 || reservationLoad.loading || reservationLoad.error) && (
                                <div className="border-t pt-4 space-y-2">
                                    <p className="text-sm font-medium">{t("availability.reservedPeriods")}</p>
                                    {reservationLoad.error && <p role="alert" className="text-sm text-destructive">{reservationLoad.error}</p>}
                                    {reservationLoad.loading && <p className="text-sm text-muted-foreground">{t("availability.loadingReserved")}</p>}
                                    {reserved.map((period, index) => (
                                        <p key={`${period.startDate}-${period.endDate}-${index}`} className="rounded-md border p-2.5 text-sm text-muted-foreground">
                                            {formatDate(period.startDate, dateLocale)} - {formatDate(period.endDate, dateLocale)}
                                        </p>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
