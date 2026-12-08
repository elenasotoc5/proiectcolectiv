import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import en from "@/i18n/locales/en";
import ro from "@/i18n/locales/ro";
import { TOKEN_KEY, USER_ID_KEY } from "@/lib/auth";
import App from "./App";

const profile = {
    userId: 1,
    firstName: "Ana",
    lastName: "Pop",
    email: "ana@example.com",
    preferences: [],
    preferredCounties: [],
    activities: [],
    hasHome: false,
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
    localStorage.setItem(TOKEN_KEY, "test-token");
    localStorage.setItem(USER_ID_KEY, "1");
    sessionStorage.setItem("currentView", "profile");
    fetchMock = vi.fn(async (url: string) => {
        if (String(url).endsWith("/users/1/profile")) return Response.json(profile);
        if (String(url).endsWith("/homes/mine")) return Response.json([]);
        return Response.json([]);
    });
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(async () => {
    cleanup();
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
    await act(() => i18n.changeLanguage("en"));
});

it("keeps unsaved profile preferences when the language is switched", async () => {
    render(
        <MemoryRouter>
            <App />
        </MemoryRouter>,
    );

    const preferencesTab = await screen.findByRole("tab", { name: en.profile.tabs.preferences });
    fireEvent.mouseDown(preferencesTab, { button: 0 });
    fireEvent.click(preferencesTab);
    const earlyBird = await screen.findByRole("button", { name: en.profile.tags.earlyBird });
    const profileLoads = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/users/1/profile")).length;
    const loadsBefore = profileLoads();
    fireEvent.click(earlyBird);
    expect(screen.getByText(en.profile.preferences.activeTags.replace("{{count}}", "1"))).toBeTruthy();

    await act(() => i18n.changeLanguage("ro"));

    expect(profileLoads()).toBe(loadsBefore);
    expect(screen.getByText(ro.profile.preferences.activeTags.replace("{{count}}", "1"))).toBeTruthy();
    expect(screen.getAllByText(ro.profile.tags.earlyBird).length).toBeGreaterThan(1);
});
