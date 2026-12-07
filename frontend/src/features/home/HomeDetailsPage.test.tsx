import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import HomeDetailsPage from "./HomeDetailsPage";

vi.mock("@/features/home/HomePhotos", () => ({ HomePhotoGallery: () => null }));
vi.mock("@/features/home/HomeAvailabilityCalendar", () => ({ default: () => null }));
vi.mock("@/features/swap-requests/RequestSwapDialog", () => ({ default: () => null }));
vi.mock("@/features/counties/counties", () => ({ useCounties: () => [], getCountyName: () => "" }));

const home = {
    id: 11,
    ownerId: 5,
    title: "Test home",
    city: "Cluj-Napoca",
    description: "An apartment near the park.",
    housingType: "Apartment",
    guestCapacity: 2,
    amenities: [],
};

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("contacts the owner directly even when a swap is already pending", async () => {
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
        if (url.endsWith("/homes/11")) return Response.json(home);
        if (url.endsWith("/swap-requests/sent")) {
            return Response.json([{
                id: 12, targetHomeId: home.id, status: "PENDING", startDate: "2026-06-01", endDate: "2026-06-07",
            }]);
        }
        if (url.endsWith("/conversations/with/5") && options?.method === "POST") {
            return Response.json({ id: 7 });
        }
        throw new Error(`Unexpected request ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    const onOpenConversation = vi.fn();
    render(<HomeDetailsPage homeId={home.id} isOwner={false} onBack={vi.fn()} onOpenConversation={onOpenConversation} />);

    const swapButton = await screen.findByRole("button", { name: "Request Pending" }) as HTMLButtonElement;
    expect(swapButton.disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Message Owner" }));
    await waitFor(() => expect(onOpenConversation).toHaveBeenCalledWith(7));
    expect(fetchMock.mock.calls.filter(([, options]) => options?.method === "POST")
        .map(([url]) => new URL(url).pathname)).toEqual(["/api/v1/conversations/with/5"]);
});
