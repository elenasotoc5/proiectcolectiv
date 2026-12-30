import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import en from "@/i18n/locales/en";
import ExploreHomesPage from "./ExploreHomesPage";

const homes = ["Casa din deal", "Cabana de la lac", "Apartamentul din centru"].map((title, index) => ({
    id: index + 1,
    ownerId: index + 10,
    title,
    city: "Cluj-Napoca",
    county: "CJ",
    description: "",
    housingType: "HOUSE",
    guestCapacity: 4,
    amenities: [],
    hostActivities: index === 0
        ? [{ id: 1, title: "Gym access", description: "Volleyball on Tuesdays", category: "Sports & Fitness" }]
        : [],
}));

function mockHomesApi() {
    const likedIds = new Set<number>();
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
        const path = new URL(url).pathname;
        if (path === "/api/v1/homes") return Response.json(homes);
        if (path === "/api/v1/homes/liked") {
            return Response.json(homes.filter((home) => likedIds.has(home.id)));
        }

        const likePath = path.match(/^\/api\/v1\/homes\/(\d+)\/like$/);
        if (likePath) {
            const homeId = Number(likePath[1]);
            if (options?.method === "DELETE") {
                likedIds.delete(homeId);
                return new Response(null, { status: 204 });
            }
            likedIds.add(homeId);
            return Response.json({}, { status: 201 });
        }

        return Response.json([]);
    });
    vi.stubGlobal("fetch", fetchMock);
    return { fetchMock, likedIds };
}

const backButton = () => screen.getByRole("button", { name: en.explore.previousHome }) as HTMLButtonElement;
const passButton = () => screen.getByRole("button", { name: en.explore.passLabel }) as HTMLButtonElement;
const likeButton = () => screen.getByRole("button", { name: en.explore.likeLabel }) as HTMLButtonElement;
const findHome = (index: number) => screen.findByRole("img", { name: homes[index].title });

async function openExploreHomes() {
    render(<ExploreHomesPage />);
    await findHome(0);
    await waitFor(() => expect(passButton().disabled).toBe(false));
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("returns through passed and liked cards and saves a changed Pass only once", async () => {
    const { fetchMock, likedIds } = mockHomesApi();
    await openExploreHomes();
    expect(backButton().disabled).toBe(true);

    fireEvent.click(passButton());
    await findHome(1);
    fireEvent.click(likeButton());
    await findHome(2);
    fireEvent.click(passButton());
    await screen.findByRole("heading", { name: en.explore.allSeenTitle });

    fireEvent.click(backButton());
    await findHome(2);
    fireEvent.click(backButton());
    await findHome(1);
    fireEvent.click(backButton());
    await findHome(0);
    expect(backButton().disabled).toBe(true);

    fireEvent.click(likeButton());
    await findHome(1);
    fireEvent.click(backButton());
    await findHome(0);
    fireEvent.click(likeButton());
    await findHome(1);
    fireEvent.click(likeButton());
    await findHome(2);

    const postedLikes = fetchMock.mock.calls
        .filter(([, options]) => options?.method === "POST")
        .map(([url]) => new URL(url).pathname);
    expect(postedLikes).toEqual(["/api/v1/homes/2/like", "/api/v1/homes/1/like"]);
    expect(likedIds).toEqual(new Set([1, 2]));
});

it("keeps a like on Back and removes it when the revisited card is passed", async () => {
    const { likedIds } = mockHomesApi();
    await openExploreHomes();

    fireEvent.click(likeButton());
    await findHome(1);
    fireEvent.click(backButton());
    await findHome(0);
    expect(likedIds.has(1)).toBe(true);

    fireEvent.click(passButton());
    await findHome(1);
    expect(likedIds.has(1)).toBe(false);
    fireEvent.click(backButton());
    await findHome(0);
});

it("clears Back history when the search changes and retains passed homes until restart", async () => {
    mockHomesApi();
    await openExploreHomes();

    fireEvent.click(passButton());
    await findHome(1);
    expect(backButton().disabled).toBe(false);

    fireEvent.change(screen.getByRole("searchbox", { name: en.explore.searchLabel }), {
        target: { value: homes[2].title },
    });
    await findHome(2);
    expect(backButton().disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: en.explore.clearSearch }));
    await findHome(1);
    expect(backButton().disabled).toBe(true);

    fireEvent.click(passButton());
    await findHome(2);
    fireEvent.click(passButton());
    fireEvent.click(await screen.findByRole("button", { name: en.explore.swipeAgain }));
    await findHome(0);
    expect(backButton().disabled).toBe(true);
});

it("shows the host's activities on each card so users can match on more than the house", async () => {
    mockHomesApi();
    await openExploreHomes();

    const activities = screen.getByRole("region", { name: en.homes.hostActivities.title });
    expect(within(activities).getByText("Gym access")).toBeTruthy();

    fireEvent.click(passButton());
    await findHome(1);
    expect(screen.getByText(en.homes.hostActivities.empty)).toBeTruthy();
    expect(screen.queryByText("Gym access")).toBeNull();
});
