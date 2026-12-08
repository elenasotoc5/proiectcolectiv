import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import i18n from "@/i18n";
import en from "@/i18n/locales/en";
import ro from "@/i18n/locales/ro";
import ExploreHomesPage from "./ExploreHomesPage";

const homeWithoutPhotos = {
    id: 5,
    ownerId: 2,
    title: "Casa din deal",
    city: "Cluj-Napoca",
    county: "CJ",
    description: "Liniște",
    housingType: "HOUSE",
    guestCapacity: 4,
    amenities: [],
};

afterEach(async () => {
    cleanup();
    vi.unstubAllGlobals();
    await act(() => i18n.changeLanguage("en"));
});

it("shows a translated message instead of the browser's \"Failed to fetch\"", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => {
        throw new TypeError("Failed to fetch");
    }));
    await act(() => i18n.changeLanguage("ro"));
    render(<ExploreHomesPage />);

    const alerts = await screen.findAllByRole("alert");
    expect(alerts.some((alert) => alert.textContent?.includes(ro.apiErrors.networkError))).toBe(true);
    expect(document.body.textContent).not.toContain("Failed to fetch");
});

it("writes the image placeholder text in the selected language", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
        if (String(url).endsWith("/api/v1/homes")) return Response.json([homeWithoutPhotos]);
        return Response.json([]);
    }));
    await act(() => i18n.changeLanguage("ro"));
    render(<ExploreHomesPage />);

    const image = await screen.findByRole("img", { name: homeWithoutPhotos.title });
    const src = decodeURIComponent(image.getAttribute("src") ?? "");
    expect(src).toContain(ro.explore.noImageAvailable);
    expect(src).not.toContain(en.explore.noImageAvailable);
});
