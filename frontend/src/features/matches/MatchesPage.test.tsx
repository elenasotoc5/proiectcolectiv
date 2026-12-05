import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import MatchesPage from "./MatchesPage";

vi.mock("@/features/counties/counties", () => ({
    useCounties: () => [],
    getCountyName: (id: string) => id === "CJ" ? "Cluj" : id,
}));

const match = {
    homeId: 42,
    ownerId: 7,
    ownerName: "Ada Lovelace",
    title: "Sunny city apartment",
    city: "Cluj-Napoca",
    county: "CJ",
    housingType: "Apartment",
    guestCapacity: 3,
    possibleSwapPeriods: [{ startDate: "2026-12-01", endDate: "2026-12-07" }],
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("renders matching API results with owner, location, dates, and a details action", async () => {
    const fetchMock = vi.fn(async (url: string) => {
        if (url.endsWith("/api/v1/matches")) return Response.json([match]);
        return Response.json([]);
    });
    const onViewHome = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<MatchesPage onNavigate={vi.fn()} onViewHome={onViewHome} />);

    expect(await screen.findByText("Sunny city apartment")).toBeTruthy();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("Cluj-Napoca, Cluj")).toBeTruthy();
    expect(screen.getByText("Dec 1, 2026 – Dec 7, 2026")).toBeTruthy();
    expect(screen.queryByText("Other home")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "View home" }));
    expect(onViewHome).toHaveBeenCalledWith(42);
});

it("shows an empty state when the matching API returns no homes", async () => {
    vi.stubGlobal("fetch", async () => Response.json([]));

    render(<MatchesPage onNavigate={vi.fn()} onViewHome={vi.fn()} />);

    expect(await screen.findByText("Looking for Compatible Swap Partners")).toBeTruthy();
    expect(screen.getByText(/no homes currently match your exchange preferences and available dates/i)).toBeTruthy();
});

it("shows API errors and lets the user retry", async () => {
    let attempts = 0;
    vi.stubGlobal("fetch", async () => {
        attempts += 1;
        return attempts === 1
            ? Response.json({ message: "Matching service unavailable" }, { status: 503 })
            : Response.json([match]);
    });

    render(<MatchesPage onNavigate={vi.fn()} onViewHome={vi.fn()} />);

    expect(await screen.findByRole("alert")).toHaveProperty(
        "textContent",
        expect.stringContaining("Matching service unavailable (503)"),
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Sunny city apartment")).toBeTruthy();
});
