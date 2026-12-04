import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import HomeAvailabilityCalendar from "./HomeAvailabilityCalendar";

vi.mock("@/components/ui/calendar", () => ({
    Calendar: ({ onSelect }: { onSelect?: (range: { from: Date; to: Date }) => void }) =>
        onSelect && (
            <button type="button" onClick={() => onSelect({
                from: new Date(2099, 0, 3),
                to: new Date(2099, 0, 5),
            })}>
                Select test dates
            </button>
        ),
}));

const available = { id: 1, startDate: "2099-01-03", endDate: "2099-01-05" };
const reserved = { startDate: "2099-01-10", endDate: "2099-01-12" };
const availableLabel = "Jan 3, 2099 - Jan 5, 2099";
const reservedLabel = "Jan 10, 2099 - Jan 12, 2099";

function deferredResponse() {
    let resolve!: (response: Response) => void;
    const promise = new Promise<Response>((complete) => { resolve = complete; });
    return { promise, resolve };
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("displays availability while reservations are still loading, then displays both", async () => {
    const reservationsResponse = deferredResponse();
    vi.stubGlobal("fetch", (url: string) => url.endsWith("/availability")
        ? Promise.resolve(Response.json([available]))
        : reservationsResponse.promise);

    render(<HomeAvailabilityCalendar homeId={1} readOnly />);

    expect(await screen.findByText(availableLabel)).toBeTruthy();
    expect(screen.getByText("Loading reserved periods...")).toBeTruthy();
    reservationsResponse.resolve(Response.json([reserved]));
    expect(await screen.findByText(reservedLabel)).toBeTruthy();
    expect(screen.getByText(availableLabel)).toBeTruthy();
});

it("keeps availability visible when the reservations endpoint returns an HTTP error", async () => {
    vi.stubGlobal("fetch", async (url: string) => url.endsWith("/availability")
        ? Response.json([available])
        : Response.json({ message: "Unavailable" }, { status: 503 }));

    render(<HomeAvailabilityCalendar homeId={1} readOnly />);

    expect(await screen.findByText(availableLabel)).toBeTruthy();
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Could not load reserved dates (503). Unavailable");
});

it("keeps reservations visible when the availability request fails", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
        if (url.endsWith("/availability")) throw new TypeError("Network error");
        return Response.json([reserved]);
    });

    render(<HomeAvailabilityCalendar homeId={1} readOnly />);

    expect(await screen.findByText(reservedLabel)).toBeTruthy();
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Could not load availability.");
    expect(screen.queryByText("No available dates.")).toBeNull();
});

it("aborts pending requests and discards late results after changing homes", async () => {
    const oldReservations = deferredResponse();
    const fetchPeriods = vi.fn((url: string, _options: RequestInit) => {
        if (url.endsWith("/1/reserved-dates")) return oldReservations.promise;
        if (url.endsWith("/1/availability")) return Promise.resolve(Response.json([available]));
        return Promise.resolve(Response.json([]));
    });
    vi.stubGlobal("fetch", fetchPeriods);

    const { rerender } = render(<HomeAvailabilityCalendar homeId={1} readOnly />);
    expect(await screen.findByText(availableLabel)).toBeTruthy();

    rerender(<HomeAvailabilityCalendar homeId={2} readOnly />);
    expect(screen.queryByText(availableLabel)).toBeNull();
    expect(await screen.findByText("No available dates.")).toBeTruthy();
    const oldRequest = fetchPeriods.mock.calls.find(([url]) => url.endsWith("/1/reserved-dates"));
    expect(oldRequest?.[1].signal?.aborted).toBe(true);

    await act(async () => oldReservations.resolve(Response.json([reserved])));
    expect(screen.queryByText(reservedLabel)).toBeNull();
});

it("shows newly saved availability even if refreshing reservations fails", async () => {
    let saved = false;
    vi.stubGlobal("fetch", async (url: string, options: RequestInit) => {
        if (options.method === "POST") {
            saved = true;
            return Response.json(available, { status: 201 });
        }
        if (url.endsWith("/availability")) return Response.json(saved ? [available] : []);
        return saved ? new Response(null, { status: 503 }) : Response.json([]);
    });

    render(<HomeAvailabilityCalendar homeId={1} />);
    await screen.findByText("No available dates.");
    fireEvent.click(screen.getByRole("button", { name: "Select test dates" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Availability" }));

    expect(await screen.findByText(availableLabel)).toBeTruthy();
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Could not load reserved dates (503).");
    await waitFor(() => expect(screen.getByText("Select a start and end date")).toBeTruthy());
});
