import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { AlertCircle, Loader2, MessageSquareText, Star } from "lucide-react";
import i18n from "i18next";
import { useTranslation } from "react-i18next";

import { Card, CardContent } from "@/components/ui/card";
import { useDateLocale } from "@/i18n/useDateLocale";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

export interface UserReview {
    id: number;
    reviewerName: string;
    rating: number;
    comment: string | null;
    createdAt: string;
}

interface UserReviewsSummary {
    userId: number;
    averageRating: number;
    reviewCount: number;
    reviews: UserReview[];
}

interface UserReviewsSectionProps {
    userId: number;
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
            throw new Error("profile.publicProfile.errors.invalidReview");
        }

        return {
            id: review.id,
            reviewerName: review.reviewerName.trim(),
            rating: review.rating,
            comment: review.comment,
            createdAt: review.createdAt,
        };
    });
}

function parseReviewsSummary(data: unknown, userId: number): UserReviewsSummary {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("profile.publicProfile.errors.invalidReviews");
    }

    const summary = data as Record<string, unknown>;
    if (
        typeof summary.userId !== "number" ||
        summary.userId !== userId ||
        typeof summary.averageRating !== "number" ||
        !Number.isFinite(summary.averageRating) ||
        typeof summary.reviewCount !== "number" ||
        !Number.isInteger(summary.reviewCount) ||
        summary.reviewCount < 0
    ) {
        throw new Error("profile.publicProfile.errors.invalidReviews");
    }

    const reviews = parseReviews(summary.reviews);
    if (
        summary.reviewCount !== reviews.length ||
        (summary.reviewCount === 0 && summary.averageRating !== 0) ||
        (summary.reviewCount > 0 && (summary.averageRating < 1 || summary.averageRating > 5))
    ) {
        throw new Error("profile.publicProfile.errors.invalidReviews");
    }

    return {
        userId: summary.userId,
        averageRating: summary.averageRating,
        reviewCount: summary.reviewCount,
        reviews,
    };
}

function RatingStars({ rating, label }: { rating: number; label: string }) {
    return (
        <span className="inline-flex items-center gap-0.5" aria-label={label}>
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

export default function UserReviewsSection({ userId }: UserReviewsSectionProps) {
    const { t } = useTranslation();
    const dateLocale = useDateLocale();
    const [summary, setSummary] = useState<UserReviewsSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useLocalizedMessage();

    useEffect(() => {
        const controller = new AbortController();

        const loadReviews = async () => {
            try {
                const response = await fetch(`${API_URL}/api/v1/users/${userId}/reviews`, {
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(`http:${response.status}`);
                }

                const data: unknown = await response.json();
                if (!controller.signal.aborted) {
                    setSummary(parseReviewsSummary(data, userId));
                }
            } catch (err) {
                if (!controller.signal.aborted && err instanceof Error) {
                    if (err.message.startsWith("http:")) {
                        const status = Number(err.message.slice(5));
                        setError(() => i18n.t("profile.publicProfile.errors.reviewsLoad", { status }));
                    } else if (err.message === "profile.publicProfile.errors.invalidReview") {
                        setError(() => i18n.t("profile.publicProfile.errors.invalidReview"));
                    } else if (err.message === "profile.publicProfile.errors.invalidReviews") {
                        setError(() => i18n.t("profile.publicProfile.errors.invalidReviews"));
                    } else {
                        setError(() => i18n.t("profile.publicProfile.errors.network"));
                    }
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        void loadReviews();
        return () => controller.abort();
    }, [userId, setError]);

    return (
        <section aria-labelledby="user-reviews-heading" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 id="user-reviews-heading" className="text-xl font-semibold tracking-tight">
                        {t("profile.publicProfile.reviews")}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {t("profile.publicProfile.reviewsDescription")}
                    </p>
                </div>

                {!loading && !error && summary && summary.reviewCount > 0 && (
                    <div className="flex items-center gap-2 rounded-xl border bg-card px-4 py-2.5">
                        <Star aria-hidden="true" className="size-5 fill-amber-400 text-amber-400" />
                        <span className="text-lg font-semibold">{summary.averageRating.toFixed(1)}</span>
                        <span className="text-sm text-muted-foreground">{t("profile.publicProfile.averageOutOf")}</span>
                        <span className="text-sm text-muted-foreground">
                            ({t("profile.publicProfile.reviewCount", { count: summary.reviewCount })})
                        </span>
                    </div>
                )}
            </div>

            {loading ? (
                <div role="status" className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    {t("profile.publicProfile.loadingReviews")}
                </div>
            ) : error ? (
                <div role="alert" className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                    <AlertCircle className="size-4 shrink-0" />
                    {error}
                </div>
            ) : summary?.reviewCount === 0 ? (
                <Card className="border-dashed">
                    <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
                        <MessageSquareText className="size-8 text-muted-foreground" />
                        <p className="font-medium">{t("profile.publicProfile.noReviewsTitle")}</p>
                        <p className="text-sm text-muted-foreground">
                            {t("profile.publicProfile.noReviewsDescription")}
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-3">
                    {summary?.reviews.map((review) => (
                        <Card key={review.id}>
                            <CardContent className="space-y-3 p-5">
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="flex items-center gap-3">
                                        <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                                            {review.reviewerName.slice(0, 1).toUpperCase()}
                                        </span>
                                        <span className="font-medium">
                                            {review.reviewerName || t("profile.publicProfile.reviewerFallback")}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                                        <RatingStars
                                            rating={review.rating}
                                            label={t("profile.publicProfile.ratingStars", { rating: review.rating })}
                                        />
                                        <time
                                            dateTime={review.createdAt}
                                            className="text-sm text-muted-foreground"
                                        >
                                            {format(parseISO(review.createdAt), "PP", { locale: dateLocale })}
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