import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import UserReviewsSection from "./UserReviewsSection";

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it("renders the backend rating summary and review details", async () => {
    const fetchMock = vi.fn(async () => Response.json({
        userId: 12,
        averageRating: 4.5,
        reviewCount: 2,
        reviews: [
            {
                id: 1,
                reviewerId: 8,
                reviewerName: "Alex Morgan",
                rating: 5,
                comment: "A thoughtful and reliable exchange partner.",
                createdAt: "2026-02-01T10:00:00Z",
            },
            {
                id: 2,
                reviewerId: 9,
                reviewerName: "Sam Lee",
                rating: 4,
                comment: "Everything went smoothly.",
                createdAt: "2026-01-15T10:00:00Z",
            },
        ],
    }));
    vi.stubGlobal("fetch", fetchMock);

    render(<UserReviewsSection userId={12} />);

    expect(await screen.findByText("Feedback from completed exchanges.")).toBeTruthy();
    expect(await screen.findByText("4.5")).toBeTruthy();
    expect(screen.getByText("(2 reviews)")).toBeTruthy();
    expect(screen.getByText("A thoughtful and reliable exchange partner.")).toBeTruthy();
    expect(screen.getByText("Feb 1, 2026")).toBeTruthy();
    expect(screen.getByLabelText("5 out of 5 stars")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("http://localhost:8080/api/v1/users/12/reviews", {
        signal: expect.any(AbortSignal),
    });
});

it("shows a neutral empty state without presenting a zero-star rating", async () => {
    vi.stubGlobal("fetch", async () => Response.json({
        userId: 12,
        averageRating: 0,
        reviewCount: 0,
        reviews: [],
    }));

    render(<UserReviewsSection userId={12} />);

    expect(await screen.findByText("No reviews yet")).toBeTruthy();
    expect(screen.getByText("This user hasn't received feedback from an exchange yet.")).toBeTruthy();
    expect(screen.queryByText("0.0")).toBeNull();
    expect(screen.queryByLabelText("0 out of 5 stars")).toBeNull();
});

it("reports an invalid reviews response instead of showing an empty state", async () => {
    vi.stubGlobal("fetch", async () => Response.json({
        userId: 12,
        averageRating: 4,
        reviewCount: 0,
        reviews: [],
    }));

    render(<UserReviewsSection userId={12} />);

    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Invalid reviews response.");
    expect(screen.queryByText("No reviews yet")).toBeNull();
});

it("does not mistake an unavailable reviews endpoint for an empty profile", async () => {
    vi.stubGlobal("fetch", async () => Response.json(
        { message: "Not Found" },
        { status: 404 },
    ));

    render(<UserReviewsSection userId={12} />);

    expect(await screen.findByRole("alert")).toHaveProperty(
        "textContent",
        "Could not load reviews (404).",
    );
    expect(screen.queryByText("No reviews yet")).toBeNull();
    expect(screen.queryByText("0.0")).toBeNull();
});