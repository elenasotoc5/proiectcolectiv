import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import ro from "@/i18n/locales/ro";
import { USER_KEY } from "@/lib/auth";
import RequestSwapDialog from "./RequestSwapDialog";
import type { SwapHome } from "./swapRequestsApi";

const myHome: SwapHome = { id: 10, title: "My flat", city: "Cluj-Napoca", county: "CJ", guestCapacity: 2 } as SwapHome;
const targetHome: SwapHome = { id: 20, title: "Their house", city: "Brașov", county: "BV", guestCapacity: 3 } as SwapHome;

const yearAhead = () => {
    const end = new Date();
    end.setFullYear(end.getFullYear() + 1);
    return end.toISOString().slice(0, 10);
};

function mockApi(swapError: { status: number; body: unknown }) {
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
        if (url.endsWith("/homes/mine")) return Response.json([myHome]);
        if (url.endsWith("/availability")) {
            return Response.json([{ id: 1, startDate: "2000-01-01", endDate: yearAhead() }]);
        }
        if (url.endsWith("/swap-requests") && options?.method === "POST") {
            return Response.json(swapError.body, { status: swapError.status });
        }
        if (url.endsWith("/auth/resend-verification")) return Response.json({ message: "ok" });
        return Response.json({});
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
}

async function sendRequest(sendLabel = "Send request") {
    render(<RequestSwapDialog open onOpenChange={vi.fn()} targetHome={targetHome} />);
    const grid = await screen.findByRole("grid");
    const day = within(grid)
        .getAllByRole("button")
        .find((button) => !button.hasAttribute("disabled"));
    fireEvent.click(day!);
    const send = screen.getByRole("button", { name: sendLabel });
    await waitFor(() => expect(send.hasAttribute("disabled")).toBe(false));
    fireEvent.click(send);
}

afterEach(async () => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
    await act(() => i18n.changeLanguage("en"));
});

it("explains email verification and resends the email when the API returns EMAIL_VERIFICATION_REQUIRED", async () => {
    localStorage.setItem(USER_KEY, JSON.stringify({ id: 1, email: "ana@example.com" }));
    const fetchMock = mockApi({
        status: 403,
        body: { errorCode: 403, code: "EMAIL_VERIFICATION_REQUIRED", message: "You must verify your email before creating swap requests" },
    });
    await sendRequest();

    expect(await screen.findByText("Your email address needs to be verified")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Resend verification email" }));

    expect(await screen.findByText(/A new verification email has been sent/)).toBeTruthy();
    const resendCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith("/auth/resend-verification"));
    expect(JSON.parse(String(resendCall![1]!.body))).toEqual({ email: "ana@example.com" });
});

it("shows other 403 errors as plain errors even if they mention email", async () => {
    mockApi({
        status: 403,
        body: { errorCode: 403, message: "You can only offer a home that you own (email support for help)" },
    });
    await sendRequest();

    expect(await screen.findByText(/You can only offer a home that you own/)).toBeTruthy();
    expect(screen.queryByText("Your email address needs to be verified")).toBeNull();
    expect(screen.queryByRole("button", { name: "Resend verification email" })).toBeNull();
});

it("shows the email verification panel in Romanian", async () => {
    mockApi({
        status: 403,
        body: { errorCode: 403, code: "EMAIL_VERIFICATION_REQUIRED", message: "You must verify your email before creating swap requests" },
    });
    await act(() => i18n.changeLanguage("ro"));
    await sendRequest(ro.swaps.dialog.send);

    expect(await screen.findByText(ro.swaps.verification.title)).toBeTruthy();
    expect(screen.getByRole("button", { name: ro.swaps.verification.resend })).toBeTruthy();
});

it("enforces target home guest capacity and submits the selected guest count", async () => {
    const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
        if (url.endsWith("/homes/mine")) return Response.json([myHome]);
        if (url.endsWith("/availability")) {
            return Response.json([{ id: 1, startDate: "2000-01-01", endDate: yearAhead() }]);
        }
        if (url.endsWith("/swap-requests") && options?.method === "POST") {
            const payload = JSON.parse(String(options.body));
            return Response.json({
                id: 99,
                requesterHomeId: payload.requesterHomeId,
                targetHomeId: payload.targetHomeId,
                startDate: payload.startDate,
                endDate: payload.startDate,
                guestCount: payload.guestCount,
                status: "PENDING",
                completionEligible: false,
                requesterConfirmedCompletion: false,
                targetConfirmedCompletion: false,
            });
        }
        return Response.json({});
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<RequestSwapDialog open onOpenChange={vi.fn()} targetHome={targetHome} />);

    await screen.findByRole("grid");
    const decreaseButton = screen.getByRole("button", { name: "Decrease number of guests" }) as HTMLButtonElement;
    const increaseButton = screen.getByRole("button", { name: "Increase number of guests" }) as HTMLButtonElement;

    expect(screen.getByTestId("guest-count-value").textContent).toBe("1");
    expect(screen.getByText("Up to 3 guests")).toBeTruthy();
    expect(decreaseButton.disabled).toBe(true);
    expect(increaseButton.disabled).toBe(false);

    fireEvent.click(increaseButton);
    expect(screen.getByTestId("guest-count-value").textContent).toBe("2");
    expect(decreaseButton.disabled).toBe(false);

    fireEvent.click(increaseButton);
    expect(screen.getByTestId("guest-count-value").textContent).toBe("3");
    expect(increaseButton.disabled).toBe(true);

    fireEvent.click(decreaseButton);
    expect(screen.getByTestId("guest-count-value").textContent).toBe("2");

    const day = await waitFor(() => {
        const enabled = within(screen.getByRole("grid"))
            .getAllByRole("button")
            .find((button) => !button.hasAttribute("disabled"));
        expect(enabled).toBeTruthy();
        return enabled!;
    });
    fireEvent.click(day);

    const sendButton = screen.getByRole("button", { name: "Send request" });
    await waitFor(() => expect(sendButton.hasAttribute("disabled")).toBe(false));
    fireEvent.click(sendButton);

    expect(await screen.findByText("Swap request sent")).toBeTruthy();
    expect(screen.getByText(/2 guests/)).toBeTruthy();

    const postCall = fetchMock.mock.calls.find(
        ([url, options]) => String(url).endsWith("/swap-requests") && options?.method === "POST",
    );
    expect(postCall).toBeTruthy();
    expect(JSON.parse(String(postCall![1]!.body))).toMatchObject({
        requesterHomeId: 10,
        targetHomeId: 20,
        guestCount: 2,
    });
});
