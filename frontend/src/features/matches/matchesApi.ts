import i18n from "i18next";
import { getAuthHeaders } from "@/lib/auth";
import { localizeApiError } from "@/i18n/apiErrors";
import { isLikedHome, type LikedHome } from "@/features/home/homeLikesApi";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

export interface SwapPeriod {
    startDate: string;
    endDate: string;
}

export interface HomeMatch {
    homeId: number;
    ownerId: number;
    ownerName: string;
    title: string;
    city: string;
    county: string;
    housingType: string;
    guestCapacity: number;
    possibleSwapPeriods: SwapPeriod[];
}

export class MatchesApiError extends Error {
    readonly status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = "MatchesApiError";
        this.status = status;
    }
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function isSwapPeriod(value: unknown): value is SwapPeriod {
    return isRecord(value)
        && typeof value.startDate === "string"
        && typeof value.endDate === "string";
}

function isHomeMatch(value: unknown): value is HomeMatch {
    return isRecord(value)
        && typeof value.homeId === "number"
        && typeof value.ownerId === "number"
        && typeof value.ownerName === "string"
        && typeof value.title === "string"
        && typeof value.city === "string"
        && typeof value.county === "string"
        && typeof value.housingType === "string"
        && typeof value.guestCapacity === "number"
        && Array.isArray(value.possibleSwapPeriods)
        && value.possibleSwapPeriods.every(isSwapPeriod);
}

async function checkResponse(response: Response, fallback: () => string = () => i18n.t("matches.loadFailed")): Promise<void> {
    if (response.ok) return;

    const body: unknown = await response.json().catch(() => null);
    const message = localizeApiError(isRecord(body) ? body.message : undefined, fallback());
    throw new MatchesApiError(`${message} (${response.status})`, response.status);
}

export async function getMatches(signal?: AbortSignal): Promise<HomeMatch[]> {
    const response = await fetch(`${API_URL}/api/v1/matches`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response);

    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.every(isHomeMatch)) {
        throw new Error(i18n.t("matches.invalidResponse"));
    }

    return data;
}

export async function getMutualMatches(signal?: AbortSignal): Promise<LikedHome[]> {
    const response = await fetch(`${API_URL}/api/v1/matches/mutual`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, () => i18n.t("matches.mutualLoadFailed"));
    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.every(isLikedHome)) {
        throw new Error(i18n.t("matches.invalidMutualResponse"));
    }
    return data;
}
