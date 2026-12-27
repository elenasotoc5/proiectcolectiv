import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import SwapRequestsPage from "./SwapRequestsPage";
import type { SwapRequest } from "./swapRequestsApi";

vi.mock("@/features/chat/ChatPanel", () => ({ default: () => null }));

const finishedPeriod: SwapRequest = {
    id: 1,
    requesterHomeId: 10,
    targetHomeId: 20,
    startDate: "2020-06-01",
    endDate: "2020-06-07",
    status: "ACCEPTED",
    completionEligible: true,
    requesterConfirmedCompletion: false,
    targetConfirmedCompletion: false,
};

function mockSwap(initial: SwapRequest, direction: "sent" | "received") {
    let request = initial;
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
        if (url.endsWith("/sent") || url.endsWith("/received")) {
            return Response.json(url.endsWith(`/${direction}`) ? [request] : []);
        }
        if (url.endsWith("/users/22/reviews")) return Response.json({ reviews: [] });
        if (url.endsWith("/1/complete") && options?.method === "POST") {
            const requesterConfirmedCompletion = direction === "sent" || request.requesterConfirmedCompletion;
            const targetConfirmedCompletion = direction === "received" || request.targetConfirmedCompletion;
            const completed = requesterConfirmedCompletion && targetConfirmedCompletion;
            request = {
                ...request,
                requesterConfirmedCompletion,
                targetConfirmedCompletion,
                status: completed ? "COMPLETED" : "ACCEPTED",
                completionEligible: !completed,
            };
        }
        return Response.json(request);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

async function openSwap(sectionTitle: string) {
    const toggle = await screen.findByRole("button", { name: new RegExp(`^${sectionTitle},`) });
    const section = within(toggle.closest("section")!);
    fireEvent.click(toggle);
    fireEvent.click(await section.findByRole("button", { name: /^Your home/ }));
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("keeps section counts and requests intact while toggling sections independently", async () => {
    const upcoming = {
        ...finishedPeriod,
        startDate: "2099-06-01",
        endDate: "2099-06-07",
        completionEligible: false,
    };
    const completed = { ...finishedPeriod, id: 2, status: "COMPLETED", completionEligible: false };
    const fetchMock = vi.fn(async (url: string) => Response.json(url.endsWith("/sent") ? [upcoming] : [completed]));
    vi.stubGlobal("fetch", fetchMock);
    render(<SwapRequestsPage />);

    const upcomingToggle = await screen.findByRole("button", { name: "Upcoming, 1 request" });
    const completedToggle = screen.getByRole("button", { name: "Completed, 1 request" });
    const upcomingSection = within(upcomingToggle.closest("section")!);
    const completedSection = within(completedToggle.closest("section")!);

    for (const heading of screen.getAllByRole("heading", { level: 2 })) {
        expect(within(heading).getByRole("button").getAttribute("aria-expanded")).toBe("false");
    }
    expect(screen.queryByRole("button", { name: /^Your home/ })).toBeNull();
    expect(screen.queryByText("No ongoing exchanges yet.")).toBeNull();

    fireEvent.click(within(upcomingToggle).getByText("Upcoming"));
    expect(upcomingToggle.getAttribute("aria-expanded")).toBe("true");
    expect(completedToggle.getAttribute("aria-expanded")).toBe("false");
    expect(upcomingSection.getByRole("button", { name: /^Your home/ })).toBeTruthy();

    fireEvent.click(completedToggle);
    expect(upcomingToggle.getAttribute("aria-expanded")).toBe("true");
    expect(completedToggle.getAttribute("aria-expanded")).toBe("true");
    expect(completedSection.getByRole("button", { name: /^Your home/ })).toBeTruthy();

    fireEvent.click(upcomingToggle);
    expect(upcomingToggle.getAttribute("aria-expanded")).toBe("false");
    expect(upcomingSection.queryByRole("button", { name: /^Your home/ })).toBeNull();
    expect(completedSection.getByRole("button", { name: /^Your home/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Upcoming, 1 request" })).toBe(upcomingToggle);
    expect(screen.getByRole("button", { name: "Ongoing, 0 requests" })).toBeTruthy();

    fireEvent.click(upcomingToggle);
    expect(upcomingSection.getByRole("button", { name: /^Your home/ })).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("keeps the confirmation action hidden for an ineligible accepted swap", async () => {
    mockSwap({
        ...finishedPeriod,
        startDate: "2099-06-01",
        endDate: "2099-06-07",
        completionEligible: false,
    }, "sent");
    render(<SwapRequestsPage />);

    await openSwap("Upcoming");

    expect(await screen.findByText("You can confirm after the exchange ends.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Confirm completion" })).toBeNull();
});

it("records the requester's confirmation and keeps the swap awaiting the other participant", async () => {
    const fetchMock = mockSwap(finishedPeriod, "sent");
    render(<SwapRequestsPage />);
    await openSwap("Awaiting confirmation");

    fireEvent.click(await screen.findByRole("button", { name: "Confirm completion" }));

    const progress = "You confirmed. The other participant’s confirmation is pending.";
    expect(await screen.findByText(progress)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Confirm completion" })).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/1/complete"),
        expect.objectContaining({ method: "POST" }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Back to My Swap Requests" }));
    expect(await screen.findByText(progress)).toBeTruthy();
});

it("moves the swap to Completed after the recipient confirms second", async () => {
    mockSwap({ ...finishedPeriod, requesterConfirmedCompletion: true }, "received");
    render(<SwapRequestsPage />);
    await openSwap("Awaiting confirmation");

    expect(await screen.findByText("Your confirmation is pending. The other participant confirmed.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Confirm completion" }));

    expect(await screen.findByText("You confirmed. The other participant confirmed.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Confirm completion" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to My Swap Requests" }));
    expect(await screen.findByRole("button", { name: "Completed, 1 request" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Awaiting confirmation, 0 requests" })).toBeTruthy();
    await openSwap("Completed");
    expect(await screen.findByText("You confirmed. The other participant confirmed.")).toBeTruthy();
});

const completedSwap: SwapRequest = {
    ...finishedPeriod,
    status: "COMPLETED",
    completionEligible: false,
    requesterHome: { id: 10, ownerId: 11, title: "Your home", city: "Cluj" },
    targetHome: { id: 20, ownerId: 22, title: "Their home", city: "Brașov" },
};

function mockCompletedSwap(reviews: unknown[] = [], submitResponse?: Response) {
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
        if (url.endsWith("/sent")) return Response.json([completedSwap]);
        if (url.endsWith("/received")) return Response.json([]);
        if (url.endsWith("/users/22/reviews")) return Response.json({ reviews });
        if (url.endsWith("/1/reviews") && options?.method === "POST") {
            return submitResponse ?? Response.json({
                id: 30,
                swapRequestId: 1,
                reviewerId: 11,
                reviewerName: "Reviewer",
                rating: 4,
                comment: "Great exchange",
                createdAt: "2026-12-01T10:00:00Z",
            }, { status: 201 });
        }
        return Response.json(completedSwap);
    });
    vi.stubGlobal("fetch", fetchMock);
    localStorage.setItem("lifeSwapUserId", "11");
    return fetchMock;
}

it("submits a required star rating and comment from a completed swap", async () => {
    const fetchMock = mockCompletedSwap();
    render(<SwapRequestsPage />);
    await openSwap("Completed");

    expect(await screen.findByRole("heading", { name: "Review your exchange partner" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("button", { name: "Submit review" }));
    expect(await screen.findByText("Select a rating from 1 to 5 stars.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "4 stars" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Comment (optional)" }), {
        target: { value: "Great exchange" },
    });
    const submitButton = screen.getByRole("button", { name: "Submit review" });
    fireEvent.click(submitButton);
    fireEvent.click(submitButton);

    expect(await screen.findByText("Thank you! Your review has been submitted.")).toBeTruthy();
    expect(screen.getByText("Each completed exchange allows one review. Your review has been recorded, so this form is now locked.")).toBeTruthy();
    expect(fetchMock.mock.calls.filter(([url, options]) =>
        url.endsWith("/api/v1/swap-requests/1/reviews") && options?.method === "POST",
    )).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/v1/swap-requests/1/reviews"),
        expect.objectContaining({
            method: "POST",
            body: JSON.stringify({ rating: 4, comment: "Great exchange" }),
        }),
    );
});

it("marks a previously reviewed completed swap and displays backend submission errors", async () => {
    const existingReview = {
        id: 31,
        swapRequestId: 1,
        reviewerId: 11,
        reviewerName: "Reviewer",
        rating: 5,
        comment: null,
        createdAt: "2026-12-01T10:00:00Z",
    };
    mockCompletedSwap([existingReview]);
    render(<SwapRequestsPage />);
    await openSwap("Completed");

    expect(await screen.findByText("You have already reviewed this exchange.")).toBeTruthy();
    expect(screen.getByLabelText("You have already reviewed this exchange.")).toBeTruthy();
    expect(screen.getByText("Each completed exchange allows one review. Your review has been recorded, so this form is now locked.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Submit review" })).toBeNull();
});

it("shows errors returned by the review endpoint", async () => {
    mockCompletedSwap([], Response.json({ message: "Only swap participants can leave reviews" }, { status: 403 }));
    render(<SwapRequestsPage />);
    await openSwap("Completed");

    fireEvent.click(await screen.findByRole("button", { name: "5 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit review" }));
    expect(await screen.findByText("Only swap participants can perform this action.")).toBeTruthy();
});
