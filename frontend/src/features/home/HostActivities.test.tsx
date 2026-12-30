import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import i18n from "@/i18n";
import en from "@/i18n/locales/en";
import ro from "@/i18n/locales/ro";
import { HostActivitiesList, HostActivitiesSummary } from "./HostActivities";

const activities = [
    { id: 1, title: "Gym access", description: "Join my volleyball team on Tuesdays.", category: "Sports & Fitness" },
    { id: 2, title: "Favourite cafe", description: "", category: "Food, Coffee & Dining" },
    { id: 3, title: "Co-working desk", category: "Work & Productivity" },
    { id: 4, title: "Sunday hike", category: "Outdoors & Nature" },
    { id: 5, title: "Jazz bar", category: "Nightlife & Social" },
];

afterEach(async () => {
    cleanup();
    await act(() => i18n.changeLanguage("en"));
});

it("shows up to three activities on the card and counts the rest", () => {
    render(<HostActivitiesSummary activities={activities} />);

    const section = screen.getByRole("region", { name: en.homes.hostActivities.title });
    const items = within(section).getAllByRole("listitem").map((item) => item.textContent);
    expect(items).toEqual(["Gym access", "Favourite cafe", "Co-working desk", "+2 more"]);
});

it("shows every activity without a counter when there are three or fewer", () => {
    render(<HostActivitiesSummary activities={activities.slice(0, 1)} />);

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual(["Gym access"]);
});

it("shows an empty state on the card when the host has no activities", () => {
    render(<HostActivitiesSummary activities={[]} />);

    expect(screen.getByText(en.homes.hostActivities.empty)).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
});

it("lists every activity with its translated category and description on the details page", async () => {
    await act(() => i18n.changeLanguage("ro"));
    render(<HostActivitiesList activities={activities} />);

    expect(screen.getByRole("heading", { name: ro.homes.hostActivities.title })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(activities.length);
    expect(screen.getByText(ro.profile.activityCategories.sportsFitness)).toBeTruthy();
    expect(screen.getByText("Join my volleyball team on Tuesdays.")).toBeTruthy();
});

it("shows a translated empty state on the details page when activities are missing", async () => {
    await act(() => i18n.changeLanguage("ro"));
    render(<HostActivitiesList />);

    expect(screen.getByText(ro.homes.hostActivities.empty)).toBeTruthy();
});
