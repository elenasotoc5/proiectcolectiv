import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { AlertCircle, Loader2, MessageSquareText, Star } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { clearStoredAuth, getAuthHeaders } from "@/lib/auth";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

export interface UserReview {
    id: number;
    reviewerName: string;
    rating: number;
    comment: string | null;
    createdAt: string;
}

interface UserReviewsSectionProps {
    userId: number;
    onLogout?: () => void;
}

function parseReviews(data: unknown): UserReview[] {
    if (!Array.isArray(data)) {
        throw new Error("Invalid reviews response.");
    }

    return data.map((item: unknown) => {
        if (!item || typeof item !== "object") {
            throw new Error("Invalid review in response.");
        }

        const review = item as Record<string, unknown>;
        if (
            typeof review.id !== "number" ||
            typeof review.reviewerName !== "string" ||
            typeof review.rating !== "number" ||
            !Number.isInteger(review.rating) ||
            review.rating < 1 ||
            review.rating > 5 ||
            (typeof review.comment !== "string" && review.comment !== null) ||
            typeof review.createdAt !== "string" ||
            Number.isNaN(Date.parse(review.createdAt))
        ) {
            throw new Error("Invalid review in response.");
        }

        return {
            id: review.id,
            reviewerName: review.reviewerName.trim() || "Traveler",
            rating: review.rating,
            comment: review.comment,
            createdAt: review.createdAt,
        };
    });
}

function RatingStars({ rating }: { rating: number }) {
    return (
        <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
            {Array.from({ length: 5 }, (_, index) => (
                <Star
                    key={index}
                    aria-hidden="true"
                    className={`size-4 ${index < rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`}
                />
            ))}
        </span>
    );
}

export default function UserReviewsSection({ userId, onLogout }: UserReviewsSectionProps) {
    const [reviews, setReviews] = useState<UserReview[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        const loadReviews = async () => {
            try {
                const response = await fetch(`${API_URL}/api/v1/users/${userId}/reviews`, {
                    headers: getAuthHeaders(),
                    signal: controller.signal,
                });

                if (response.status === 401) {
                    clearStoredAuth();
                    onLogout?.();
                    throw new Error("Your session has expired. Please sign in again.");
                }
                if (!response.ok) {
                    throw new Error(`Could not load reviews (${response.status}).`);
                }

                const data: unknown = await response.json();
                if (!controller.signal.aborted) {
                    setReviews(parseReviews(data));
                }
            } catch (err) {
                if (!controller.signal.aborted) {
                    setError(err instanceof Error ? err.message : "Could not load reviews.");
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        void loadReviews();
        return () => controller.abort();
    }, [userId, onLogout]);

    const averageRating = reviews.length
        ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
        : null;

    return (
        <section aria-labelledby="user-reviews-heading" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 id="user-reviews-heading" className="text-xl font-semibold tracking-tight">
                        Reviews
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Feedback from completed exchanges.
                    </p>
                </div>

                {!loading && !error && averageRating !== null && (
                    <div className="flex items-center gap-2 rounded-xl border bg-card px-4 py-2.5">
                        <Star aria-hidden="true" className="size-5 fill-amber-400 text-amber-400" />
                        <span className="text-lg font-semibold">{averageRating.toFixed(1)}</span>
                        <span className="text-sm text-muted-foreground">/ 5</span>
                        <span className="text-sm text-muted-foreground">
                            ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
                        </span>
                    </div>
                )}
            </div>

            {loading ? (
                <div role="status" className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Loading reviews...
                </div>
            ) : error ? (
                <div role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                    <AlertCircle className="size-4 shrink-0" />
                    {error}
                </div>
            ) : reviews.length === 0 ? (
                <Card className="border-dashed">
                    <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
                        <MessageSquareText className="size-8 text-muted-foreground" />
                        <p className="font-medium">No reviews yet</p>
                        <p className="text-sm text-muted-foreground">
                            This user hasn&apos;t received feedback from an exchange yet.
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-3">
                    {reviews.map((review) => (
                        <Card key={review.id}>
                            <CardContent className="space-y-3 p-5">
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex items-center gap-3">
                                        <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                                            {review.reviewerName.slice(0, 1).toUpperCase()}
                                        </span>
                                        <span className="font-medium">{review.reviewerName}</span>
                                    </div>
                                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                                        <RatingStars rating={review.rating} />
                                        <time
                                            dateTime={review.createdAt}
                                            className="text-sm text-muted-foreground"
                                        >
                                            {format(parseISO(review.createdAt), "MMM d, yyyy")}
                                        </time>
                                    </div>
                                </div>
                                {review.comment?.trim() && (
                                    <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                                        {review.comment}
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </section>
    );
}