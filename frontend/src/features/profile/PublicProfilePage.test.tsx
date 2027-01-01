import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import PublicProfilePage from "./PublicProfilePage";

afterEach(async () => {
    cleanup();
    vi.unstubAllGlobals();
    await act(() => i18n.changeLanguage("en"));
});

it("loads the public profile endpoint, displays approved fields and reviews, and never exposes private data", async () => {
    const fetchMock = vi.fn(async (url: string) => {
        if (url.endsWith("/api/v1/users/5/public-profile")) {
            return Response.json({
                userId: 5,
                firstName: "Elena",
                lastName: "Popescu",
                gender: "Female",
                occupation: "Architectural Designer",
                location: "Cluj-Napoca, Romania",
                bio: "Loves historic neighborhoods and specialty coffee.",
                avatarUrl: "https://example.test/elena.jpg",
                email: "private-leak@example.test",
                address: "Strada Secreta Nr. 99",
            });
        }
        if (url.endsWith("/api/v1/users/5/reviews")) {
            return Response.json({
                userId: 5,
                averageRating: 4.5,
                reviewCount: 2,
                reviews: [
                    {
                        id: 1,
                        reviewerId: 9,
                        reviewerName: "Alex Andrei",
                        rating: 5,
                        comment: "Great host and spotless apartment!",
                        createdAt: "2026-10-12T10:00:00Z",
                    },
                    {
                        id: 2,
                        reviewerId: 10,
                        reviewerName: "Clara Novak",
                        rating: 4,
                        comment: "Warm welcome and helpful local tips.",
                        createdAt: "2026-11-01T14:30:00Z",
                    },
                ],
            });
        }
        throw new Error(`Unexpected request ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    const onBack = vi.fn();

    render(<PublicProfilePage userId={5} onBack={onBack} />);

    expect(await screen.findByRole("heading", { name: "Elena Popescu" })).toBeTruthy();
    expect(screen.getByText("Architectural Designer")).toBeTruthy();
    expect(screen.getByText("Gender: Female")).toBeTruthy();
    expect(screen.getByText("Cluj-Napoca, Romania")).toBeTruthy();
    expect(screen.getByText("Loves historic neighborhoods and specialty coffee.")).toBeTruthy();
    expect(await screen.findByText("Great host and spotless apartment!")).toBeTruthy();
    expect(screen.getByText("4.5")).toBeTruthy();

    expect(screen.queryByText("private-leak@example.test")).toBeNull();
    expect(screen.queryByText("Strada Secreta Nr. 99")).toBeNull();
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/users/5/profile"))).toBe(false);

    await act(() => i18n.changeLanguage("ro"));
    expect(screen.getByText("Gen: Feminin")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Înapoi" }));
    expect(onBack).toHaveBeenCalledTimes(1);
});

it("handles missing optional profile fields and empty reviews gracefully", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
        if (url.endsWith("/api/v1/users/8/public-profile")) {
            return Response.json({
                userId: 8,
                firstName: null,
                lastName: null,
                gender: null,
                occupation: null,
                location: null,
                bio: null,
                avatarUrl: null,
            });
        }
        if (url.endsWith("/api/v1/users/8/reviews")) {
            return Response.json({
                userId: 8,
                averageRating: 0,
                reviewCount: 0,
                reviews: [],
            });
        }
        throw new Error(`Unexpected request ${url}`);
    }));

    render(<PublicProfilePage userId={8} onBack={vi.fn()} />);

    expect(await screen.findByRole("heading", { name: "LifeSwap member" })).toBeTruthy();
    expect(screen.getByText("This member hasn't added a bio yet.")).toBeTruthy();
    expect(screen.queryByText(/Gender:/)).toBeNull();
    expect(await screen.findByText("No reviews yet")).toBeTruthy();
});

it("calls onLogout when session is expired and shows error alert on failure", async () => {
    const onLogout = vi.fn();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 401 })));

    render(<PublicProfilePage userId={5} onBack={vi.fn()} onLogout={onLogout} />);

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(onLogout).toHaveBeenCalledTimes(1);
});
