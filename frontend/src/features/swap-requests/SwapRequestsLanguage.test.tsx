import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import en from "@/i18n/locales/en";
import ro from "@/i18n/locales/ro";
import SwapRequestsPage from "./SwapRequestsPage";
import type { SwapRequest } from "./swapRequestsApi";

vi.mock("@/features/chat/useChat", () => ({
    useChat: () => ({
        conversation: { id: 7, swapRequestId: 1, readOnly: false },
        messages: [],
        loading: false,
        loadError: "",
        connection: "connected",
        connectionError: "",
        send: vi.fn(),
    }),
}));

const pending: SwapRequest = {
    id: 1,
    requesterHomeId: 10,
    targetHomeId: 20,
    startDate: "2099-06-01",
    endDate: "2099-06-07",
    guestCount: 2,
    status: "PENDING",
    completionEligible: false,
    requesterConfirmedCompletion: false,
    targetConfirmedCompletion: false,
};

function mockApi(cancelError?: string) {
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
        if (url.endsWith("/sent")) return Response.json([pending]);
        if (url.endsWith("/received")) return Response.json([]);
        if (url.endsWith("/1/cancel") && options?.method === "POST") {
            return Response.json({ errorCode: 409, message: cancelError }, { status: 409 });
        }
        return Response.json(pending);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

afterEach(async () => {
    cleanup();
    vi.unstubAllGlobals();
    await act(() => i18n.changeLanguage("en"));
});

it("keeps an unsent chat message when the language is switched", async () => {
    const fetchMock = mockApi();
    render(<SwapRequestsPage />);
    const toggle = await screen.findByRole("button", { name: new RegExp(`^${en.swaps.sections.sent},`) });
    fireEvent.click(toggle);
    fireEvent.click(await within(toggle.closest("section")!).findByRole("button", { name: /^Your home/ }));

    const draft = await screen.findByRole("textbox", { name: en.chat.messageLabel });
    fireEvent.change(draft, { target: { value: "Salut! Mai este disponibilă?" } });
    const detailRequests = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/swap-requests/1")).length;
    const loadsBefore = detailRequests();

    await act(() => i18n.changeLanguage("ro"));

    const translated = screen.getByRole("textbox", { name: ro.chat.messageLabel }) as HTMLTextAreaElement;
    expect(translated.value).toBe("Salut! Mai este disponibilă?");
    expect(screen.getByRole("button", { name: ro.chat.sendLabel })).toBeTruthy();
    expect(detailRequests()).toBe(loadsBefore);
});

it("shows swap request API errors in the selected language and re-translates them on switch", async () => {
    mockApi("Only pending swap requests can be cancelled");
    await act(() => i18n.changeLanguage("ro"));
    render(<SwapRequestsPage />);

    fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${ro.swaps.sections.sent},`) }));
    fireEvent.click(await screen.findByRole("button", { name: ro.common.cancel }));

    expect((await screen.findByRole("alert")).textContent).toBe(ro.apiErrors.onlyPendingCancel);

    await act(() => i18n.changeLanguage("en"));

    expect(screen.getByRole("alert").textContent).toBe(en.apiErrors.onlyPendingCancel);
});
