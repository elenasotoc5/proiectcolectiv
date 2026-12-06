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
    const heading = await screen.findByRole("heading", { name: sectionTitle });
    const section = heading.closest("section")!;
    fireEvent.click(await within(section).findByRole("button"));
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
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
    const completed = await screen.findByRole("heading", { name: "Completed" });
    expect(await within(completed.closest("section")!).findByRole("button")).toBeTruthy();
});
