import i18n from "i18next";
import { getAuthHeaders } from "@/lib/auth";
import { apiErrorCode, apiErrorText, LocalizedApiError } from "@/i18n/apiErrors";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

export const SWAP_DAYS = 7;

export type SwapRequestStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "CANCELLED" | "COMPLETED";

export interface SwapHome {
    id: number;
    ownerId: number;
    title: string;
    city: string;
    county?: string;
    housingType?: string;
    guestCapacity?: number;
    primaryPhotoUrl?: string | null;
}

export interface SwapRequest {
    id: number;
    requesterHomeId: number;
    targetHomeId: number;
    requesterHome?: SwapHome;
    targetHome?: SwapHome;
    startDate: string;
    endDate: string;
    status: SwapRequestStatus;
    completionEligible: boolean;
    requesterConfirmedCompletion: boolean;
    targetConfirmedCompletion: boolean;
    createdAt?: string;
}

export interface SwapReview {
    id: number;
    swapRequestId: number;
    reviewerId: number;
    reviewerName: string;
    rating: number;
    comment: string | null;
    createdAt: string;
}

interface ReviewSummary {
    reviews: SwapReview[];
}

export interface AvailabilityPeriod {
    id: number;
    startDate: string;
    endDate: string;
}

/** Error code the API returns (403) when the user must verify their email before requesting a swap. */
export const EMAIL_VERIFICATION_REQUIRED = "EMAIL_VERIFICATION_REQUIRED";

async function checkResponse(response: Response, fallback: () => string): Promise<void> {
    if (response.ok) return;
    const body: unknown = await response.json().catch(() => null);
    throw new LocalizedApiError(apiErrorText(body), fallback, response.status, apiErrorCode(body));
}

/** Sends a new verification link to `email` (the API answers the same way whether or not the address exists). */
export async function resendVerificationEmail(email: string): Promise<void> {
    const response = await fetch(`${API_URL}/api/v1/auth/resend-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
    });
    await checkResponse(response, () => i18n.t("swaps.verification.resendFailed"));
}

export async function getMyHomes(signal?: AbortSignal): Promise<SwapHome[]> {
    const response = await fetch(`${API_URL}/api/v1/homes/mine`, { headers: getAuthHeaders(), signal });
    await checkResponse(response, () => i18n.t("swaps.api.loadHomesFailed"));
    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as SwapHome[]) : [];
}

export async function getHomeAvailability(homeId: number, signal?: AbortSignal): Promise<AvailabilityPeriod[]> {
    const response = await fetch(`${API_URL}/api/v1/homes/${homeId}/availability`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, () => i18n.t("swaps.api.loadAvailabilityFailed"));
    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as AvailabilityPeriod[]) : [];
}

export async function createSwapRequest(body: {
    requesterHomeId: number;
    targetHomeId: number;
    startDate: string;
}): Promise<SwapRequest> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests`, {
        method: "POST",
        headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    await checkResponse(response, () => i18n.t("swaps.api.sendFailed"));
    return (await response.json()) as SwapRequest;
}

export function toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

export function coversSwap(periods: AvailabilityPeriod[], start: Date): boolean {
    const from = toIsoDate(start);
    const end = new Date(start);
    end.setDate(end.getDate() + SWAP_DAYS - 1);
    const to = toIsoDate(end);
    return periods.some((p) => p.startDate <= from && p.endDate >= to);
}

export async function getSentSwapRequests(signal?: AbortSignal): Promise<SwapRequest[]> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/sent`, { headers: getAuthHeaders(), signal });
    await checkResponse(response, () => i18n.t("swaps.api.loadSentFailed"));
    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as SwapRequest[]) : [];
}

export async function getReceivedSwapRequests(signal?: AbortSignal): Promise<SwapRequest[]> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/received`, { headers: getAuthHeaders(), signal });
    await checkResponse(response, () => i18n.t("swaps.api.loadReceivedFailed"));
    const data: unknown = await response.json();
    return Array.isArray(data) ? (data as SwapRequest[]) : [];
}

export async function getSwapRequest(id: number, signal?: AbortSignal): Promise<SwapRequest> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${id}`, { headers: getAuthHeaders(), signal });
    await checkResponse(response, () => i18n.t("swaps.api.loadOneFailed"));
    return (await response.json()) as SwapRequest;
}

export async function acceptSwapRequest(id: number): Promise<SwapRequest> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${id}/accept`, {
        method: "POST",
        headers: getAuthHeaders(),
    });
    await checkResponse(response, () => i18n.t("swaps.api.acceptFailed"));
    return (await response.json()) as SwapRequest;
}

export async function rejectSwapRequest(id: number): Promise<SwapRequest> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${id}/reject`, {
        method: "POST",
        headers: getAuthHeaders(),
    });
    await checkResponse(response, () => i18n.t("swaps.api.rejectFailed"));
    return (await response.json()) as SwapRequest;
}

export async function cancelSwapRequest(id: number): Promise<SwapRequest> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${id}/cancel`, {
        method: "POST",
        headers: getAuthHeaders(),
    });
    await checkResponse(response, () => i18n.t("swaps.api.cancelFailed"));
    return (await response.json()) as SwapRequest;
}

export async function confirmSwapCompletion(id: number): Promise<SwapRequest> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${id}/complete`, {
        method: "POST",
        headers: getAuthHeaders(),
    });
    await checkResponse(response, () => i18n.t("swaps.api.completeFailed"));
    return (await response.json()) as SwapRequest;
}

function isSwapReview(value: unknown): value is SwapReview {
    return typeof value === "object" && value !== null
        && "id" in value && typeof value.id === "number"
        && "swapRequestId" in value && typeof value.swapRequestId === "number"
        && "reviewerId" in value && typeof value.reviewerId === "number"
        && "reviewerName" in value && typeof value.reviewerName === "string"
        && "rating" in value && typeof value.rating === "number"
        && "comment" in value && (typeof value.comment === "string" || value.comment === null)
        && "createdAt" in value && typeof value.createdAt === "string";
}

function isReviewSummary(value: unknown): value is ReviewSummary {
    return typeof value === "object" && value !== null
        && "reviews" in value && Array.isArray(value.reviews) && value.reviews.every(isSwapReview);
}

export async function getUserReviews(userId: number, signal?: AbortSignal): Promise<SwapReview[]> {
    const response = await fetch(`${API_URL}/api/v1/users/${userId}/reviews`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, () => i18n.t("swaps.api.loadReviewsFailed"));

    const data: unknown = await response.json();
    if (!isReviewSummary(data)) {
        throw new Error(i18n.t("swaps.api.loadReviewsFailed"));
    }

    return data.reviews;
}

export async function createSwapReview(
    swapRequestId: number,
    body: { rating: number; comment: string },
): Promise<SwapReview> {
    const response = await fetch(`${API_URL}/api/v1/swap-requests/${swapRequestId}/reviews`, {
        method: "POST",
        headers: { ...getAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    await checkResponse(response, () => i18n.t("swaps.api.submitReviewFailed"));

    const data: unknown = await response.json();
    if (!isSwapReview(data)) {
        throw new Error(i18n.t("swaps.api.submitReviewFailed"));
    }
    return data;
}
