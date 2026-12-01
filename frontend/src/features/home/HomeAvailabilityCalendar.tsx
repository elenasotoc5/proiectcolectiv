import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, Trash2 } from "lucide-react";
import { format, isWithinInterval, parseISO, startOfDay } from "date-fns";
import type { DateRange } from "react-day-picker";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getAuthHeaders } from "@/lib/auth";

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

function formatDate(date: string): string {
    return format(parseISO(date), "MMM d, yyyy");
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

export default function HomeAvailabilityCalendar({ homeId, readOnly = false }: HomeAvailabilityCalendarProps) {
    const baseUrl = `${API_URL}/api/v1/homes/${homeId}/availability`;
    const reservedUrl = `${API_URL}/api/v1/homes/${homeId}/reserved-dates`;
    const [availability, setAvailability] = useState<Availability[]>([]);
    const [reserved, setReserved] = useState<Period[]>([]);
    const [range, setRange] = useState<DateRange>();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [selectionError, setSelectionError] = useState("");
    const [actionError, setActionError] = useState("");
    const today = useMemo(() => startOfDay(new Date()), []);

    const loadPeriods = async (signal?: AbortSignal) => {
        const [availabilityResponse, reservationsResponse] = await Promise.all([
            fetch(baseUrl, { headers: getAuthHeaders(), signal }),
            fetch(reservedUrl, { headers: getAuthHeaders(), signal }),
        ]);
        if (!availabilityResponse.ok || !reservationsResponse.ok) {
            const failed = !availabilityResponse.ok ? availabilityResponse : reservationsResponse;
            const body = await failed.json().catch(() => null);
            throw new Error(readErrorMessage(body, `Could not load availability (${failed.status}).`));
        }
        const [freeData, reservedData]: [unknown, unknown] = await Promise.all([
            availabilityResponse.json(), reservationsResponse.json(),
        ]);
        return {
            free: Array.isArray(freeData) ? freeData as Availability[] : [],
            booked: Array.isArray(reservedData) ? reservedData as Period[] : [],
        };
    };

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setActionError("");
        loadPeriods(controller.signal)
            .then(({ free, booked }) => {
                if (!controller.signal.aborted) {
                    setAvailability(free);
                    setReserved(booked);
                }
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setActionError(error instanceof Error ? error.message : "Could not load availability.");
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [baseUrl, reservedUrl]);

    const addAvailability = async () => {
        setSelectionError("");
        setActionError("");
        if (!range?.from || !range.to) {
            setSelectionError("Select both a start date and an end date.");
            return;
        }
        if (range.to <= range.from) {
            setSelectionError("End date must be strictly after start date.");
            return;
        }
        for (let date = range.from; date <= range.to; date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) {
            if (dateInPeriods(date, reserved)) {
                setSelectionError("The selected range includes reserved dates.");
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
                throw new Error(readErrorMessage(body, `Could not add availability (${response.status}).`));
            }
            const periods = await loadPeriods();
            setAvailability(periods.free);
            setReserved(periods.booked);
            setRange(undefined);
        } catch (error) {
            setActionError(error instanceof Error ? error.message : "Could not add availability.");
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
                throw new Error(readErrorMessage(body, `Could not remove availability (${response.status}).`));
            }
            setAvailability((current) => current.filter((period) => period.id !== id));
        } catch (error) {
            setActionError(error instanceof Error ? error.message : "Could not remove availability.");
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
                <CardTitle>Availability</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
                {actionError && (
                    <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                        <AlertCircle className="mt-0.5 size-4 shrink-0" />
                        <span>{actionError}</span>
                    </div>
                )}
                {loading ? (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="size-4 animate-spin" /> Loading availability...
                    </div>
                ) : (
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(220px,0.65fr)]">
                        <div className="overflow-x-auto space-y-3">
                            {readOnly ? (
                                <Calendar
                                    mode="single"
                                    numberOfMonths={1}
                                    modifiers={modifiers}
                                    modifiersClassNames={modifiersClassNames}
                                    className="rounded-md border"
                                />
                            ) : (
                                <Calendar
                                    mode="range"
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
                                <span><span className="mr-1 inline-block size-3 rounded-sm bg-emerald-200 align-middle" />Available</span>
                                <span><span className="mr-1 inline-block size-3 rounded-sm bg-red-200 align-middle" />Reserved</span>
                            </div>
                        </div>
                        <div className="space-y-4">
                            {!readOnly && (
                                <div className="space-y-3">
                                    <p className="text-sm font-medium">Selected dates</p>
                                    <p className="text-sm text-muted-foreground">
                                        {range?.from
                                            ? range.to
                                                ? `${format(range.from, "MMM d, yyyy")} - ${format(range.to, "MMM d, yyyy")}`
                                                : `${format(range.from, "MMM d, yyyy")} - Select end date`
                                            : "Select a start and end date"}
                                    </p>
                                    {selectionError && <p role="alert" className="text-sm text-destructive">{selectionError}</p>}
                                    <Button type="button" className="w-full" disabled={saving} onClick={() => void addAvailability()}>
                                        {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                                        Add Availability
                                    </Button>
                                </div>
                            )}
                            <div className="border-t pt-4">
                                <p className="mb-2 text-sm font-medium">Available periods</p>
                                {availability.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">No available dates.</p>
                                ) : (
                                    <div className="space-y-2">
                                        {[...availability].sort((a, b) => a.startDate.localeCompare(b.startDate)).map((period) => (
                                            <div key={period.id} className="flex items-center justify-between gap-3 rounded-md border p-2.5">
                                                <span className="text-sm">{formatDate(period.startDate)} - {formatDate(period.endDate)}</span>
                                                {!readOnly && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        disabled={deletingId === period.id || saving}
                                                        onClick={() => void deleteAvailability(period.id)}
                                                        aria-label={`Remove availability from ${formatDate(period.startDate)} to ${formatDate(period.endDate)}`}
                                                    >
                                                        {deletingId === period.id ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4 text-destructive" />}
                                                    </Button>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {reserved.length > 0 && (
                                <div className="border-t pt-4 space-y-2">
                                    <p className="text-sm font-medium">Reserved periods</p>
                                    {reserved.map((period, index) => (
                                        <p key={`${period.startDate}-${period.endDate}-${index}`} className="rounded-md border p-2.5 text-sm text-muted-foreground">
                                            {formatDate(period.startDate)} - {formatDate(period.endDate)}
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
