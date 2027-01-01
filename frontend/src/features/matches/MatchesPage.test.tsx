import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import ExploreHomesPage from "@/features/home/ExploreHomesPage";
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

const mutualHome = {
    id: 64,
    ownerId: 12,
    title: "Riverside house",
    city: "Sibiu",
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

it("opens the homeowner's public profile from a match card and returns to matches", async () => {
    const fetchMock = vi.fn(async (url: string) => {
        if (url.endsWith("/api/v1/matches")) return Response.json([match]);
        if (url.endsWith("/api/v1/matches/mutual")) return Response.json([]);
        if (url.endsWith("/api/v1/users/7/public-profile")) {
            return Response.json({
                userId: 7,
                firstName: "Ada",
                lastName: "Lovelace",
                gender: "Female",
                location: "Cluj-Napoca",
                bio: "Analytical engines and mountain air.",
            });
        }
        if (url.endsWith("/api/v1/users/7/reviews")) {
            return Response.json({ userId: 7, averageRating: 0, reviewCount: 0, reviews: [] });
        }
        throw new Error(`Unexpected request ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<MatchesPage onNavigate={vi.fn()} onViewHome={vi.fn()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Ada Lovelace" }));

    expect(await screen.findByRole("heading", { name: "Ada Lovelace" })).toBeTruthy();
    expect(screen.getByText("Analytical engines and mountain air.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByText("Sunny city apartment")).toBeTruthy();
});

it("shows an empty state when the matching API returns no homes", async () => {
    vi.stubGlobal("fetch", async () => Response.json([]));

    render(<MatchesPage onNavigate={vi.fn()} onViewHome={vi.fn()} />);

    expect(await screen.findByText("Looking for Compatible Swap Partners")).toBeTruthy();
    expect(screen.getByText(/no homes currently match your exchange preferences and available dates/i)).toBeTruthy();
});

it("shows API errors and lets the user retry", async () => {
    let attempts = 0;
    vi.stubGlobal("fetch", async (url: string) => {
        if (url.endsWith("/api/v1/matches/mutual")) return Response.json([]);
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

it("opens a mutually liked home even when there are no compatible dates", async () => {
    vi.stubGlobal("fetch", async (url: string) =>
        Response.json(url.endsWith("/api/v1/matches/mutual") ? [mutualHome] : [])
    );
    const onViewHome = vi.fn();

    render(<MatchesPage onNavigate={vi.fn()} onViewHome={onViewHome} />);

    expect(await screen.findByRole("heading", { name: mutualHome.title })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "View home" }));
    expect(onViewHome).toHaveBeenCalledWith(mutualHome.id);
});

it.each([true, false])("shows the notification only after a new mutual match is confirmed (%s)", async (confirmed) => {
    const listing = { ...mutualHome, county: "SB", housingType: "House", guestCapacity: 2, amenities: [] };
    const ownHome = { id: 65, ownerId: 13, title: "Garden apartment", city: "Cluj-Napoca" };
    let respond!: (response: Response) => void;
    const pendingLike = new Promise<Response>((resolve) => { respond = resolve; });
    const fetchMock = vi.fn(async (url: string) => {
        if (url.endsWith("/like")) return pendingLike;
        return Response.json(url.endsWith("/api/v1/homes") ? [listing] : []);
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<ExploreHomesPage />);

    const likeButton = await screen.findByRole("button", { name: "Like home" });
    await waitFor(() => expect((likeButton as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(likeButton);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/like$/), expect.objectContaining({ method: "POST" }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await act(async () => {
        respond(Response.json(confirmed ? { match: { yourHome: ownHome, matchedHome: listing } } : {}, { status: 201 }));
    });
    if (confirmed) {
        const dialog = await screen.findByRole("dialog", { name: /it.s a match/i });
        expect(within(dialog).getByText(ownHome.title)).toBeTruthy();
        expect(within(dialog).getByText(listing.title)).toBeTruthy();
    } else {
        expect(screen.queryByRole("dialog")).toBeNull();
    }
});
