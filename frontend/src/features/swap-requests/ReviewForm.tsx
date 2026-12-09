import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Loader2, LockKeyhole, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getStoredUserId } from "@/lib/auth";
import { errorMessageProducer } from "@/i18n/apiErrors";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";
import i18n from "@/i18n";
import { createSwapReview, getUserReviews } from "./swapRequestsApi";

interface ReviewFormProps {
    swapRequestId: number;
    reviewedUserId: number;
}

type ReviewStatus = "loading" | "available" | "reviewed" | "error";

export default function ReviewForm({ swapRequestId, reviewedUserId }: ReviewFormProps) {
    const { t } = useTranslation();
    const reviewerId = getStoredUserId();
    const [status, setStatus] = useState<ReviewStatus>(reviewerId === null ? "error" : "loading");
    const [loadError, setLoadError] = useState<(() => string) | null>(() =>
        reviewerId === null ? () => i18n.t("swaps.review.statusFailed") : null,
    );
    const [retry, setRetry] = useState(0);
    const [rating, setRating] = useState(0);
    const [ratingError, setRatingError] = useState(false);
    const [comment, setComment] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useLocalizedMessage();
    const [submitted, setSubmitted] = useState(false);
    const submissionLock = useRef(false);

    useEffect(() => {
        const controller = new AbortController();
        if (reviewerId === null) return () => controller.abort();

        getUserReviews(reviewedUserId, controller.signal)
            .then((reviews) => {
                if (controller.signal.aborted) return;
                const hasReviewed = reviews.some(
                    (review) => review.swapRequestId === swapRequestId && review.reviewerId === reviewerId,
                );
                setStatus(hasReviewed ? "reviewed" : "available");
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;
                setLoadError(errorMessageProducer(error, () => i18n.t("swaps.review.statusFailed")));
                setStatus("error");
            });

        return () => controller.abort();
    }, [reviewedUserId, reviewerId, retry, swapRequestId]);

    const submit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (submissionLock.current || status !== "available") return;
        if (rating < 1 || rating > 5) {
            setRatingError(true);
            return;
        }

        submissionLock.current = true;
        setSubmitting(true);
        setSubmitError(null);
        try {
            await createSwapReview(swapRequestId, { rating, comment });
            setSubmitted(true);
            setStatus("reviewed");
        } catch (error) {
            setSubmitError(errorMessageProducer(error, () => i18n.t("swaps.api.submitReviewFailed")));
        } finally {
            submissionLock.current = false;
            setSubmitting(false);
        }
    };

    return (
        <section
            className={`space-y-4 rounded-xl border p-4 sm:p-5 ${
                status === "reviewed" ? "border-emerald-500/30 bg-emerald-500/5" : "bg-background"
            }`}
            aria-labelledby={`review-title-${swapRequestId}`}
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id={`review-title-${swapRequestId}`} className="font-semibold">{t("swaps.review.title")}</h2>
                {status === "reviewed" && (
                    <Badge
                        variant="outline"
                        aria-label={t("swaps.review.alreadyReviewed")}
                        title={t("swaps.review.alreadyReviewed")}
                        className="rounded-full border-emerald-500/30 bg-emerald-500/10 p-1 text-emerald-700"
                    >
                        <LockKeyhole aria-hidden="true" className="size-3.5" />
                    </Badge>
                )}
            </div>

            {status === "loading" ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
                    <Loader2 className="size-4 animate-spin" />
                    {t("swaps.review.checking")}
                </p>
            ) : status === "error" ? (
                <div className="space-y-3">
                    <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                        {loadError?.()}
                    </p>
                    {reviewerId !== null && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setLoadError(null);
                                setStatus("loading");
                                setRetry((value) => value + 1);
                            }}
                        >
                            {t("swaps.review.tryAgain")}
                        </Button>
                    )}
                </div>
            ) : status === "reviewed" ? (
                <div className="space-y-3">
                    <p role={submitted ? "status" : undefined} className="text-sm font-medium text-foreground">
                        {submitted ? t("swaps.review.submitted") : t("swaps.review.alreadyReviewed")}
                    </p>
                    <div role="note" className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-background/70 p-3 text-sm text-muted-foreground">
                        <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                        <p>{t("swaps.review.onePerExchange")}</p>
                    </div>
                </div>
            ) : (
                <form className="space-y-4" onSubmit={(event) => void submit(event)}>
                    <fieldset className="space-y-2" aria-describedby={ratingError ? `rating-error-${swapRequestId}` : undefined}>
                        <legend className="text-sm font-medium">{t("swaps.review.ratingLabel")}</legend>
                        <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((value) => (
                                <button
                                    key={value}
                                    type="button"
                                    aria-label={t("swaps.review.starLabel", { count: value })}
                                    aria-pressed={rating === value}
                                    aria-invalid={ratingError && rating === 0}
                                    onClick={() => {
                                        setRating(value);
                                        setRatingError(false);
                                    }}
                                    className="rounded-md p-1 text-amber-500 transition-colors hover:bg-amber-500/10 focus-visible:outline-2 focus-visible:outline-primary"
                                >
                                    <Star className={`size-7 ${value <= rating ? "fill-current" : ""}`} />
                                </button>
                            ))}
                        </div>
                        {ratingError && (
                            <p id={`rating-error-${swapRequestId}`} role="alert" className="text-sm text-destructive">
                                {t("swaps.review.ratingRequired")}
                            </p>
                        )}
                    </fieldset>

                    <div className="space-y-2">
                        <label htmlFor={`review-comment-${swapRequestId}`} className="text-sm font-medium">
                            {t("swaps.review.commentLabel")}
                        </label>
                        <textarea
                            id={`review-comment-${swapRequestId}`}
                            value={comment}
                            onChange={(event) => setComment(event.target.value)}
                            maxLength={1000}
                            rows={4}
                            placeholder={t("swaps.review.commentPlaceholder")}
                            className="flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        />
                        <p className="text-right text-xs text-muted-foreground">{comment.length}/1000</p>
                    </div>

                    {submitError && (
                        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                            {submitError}
                        </p>
                    )}

                    <Button type="submit" disabled={submitting}>
                        {submitting && <Loader2 className="mr-2 size-4 animate-spin" />}
                        {submitting ? t("swaps.review.submitting") : t("swaps.review.submit")}
                    </Button>
                </form>
            )}
        </section>
    );
}
