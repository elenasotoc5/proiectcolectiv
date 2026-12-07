import i18n from "i18next";
import { getAuthHeaders } from "@/lib/auth";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

export interface LikedHome {
    id: number;
    ownerId: number;
    title: string;
    city: string;
    county?: string;
    description?: string;
    housingType?: string;
    guestCapacity?: number;
    amenities?: string[];
    primaryPhotoUrl?: string | null;
}

async function checkResponse(response: Response, fallback: string): Promise<void> {
    if (response.ok) return;
    const body: unknown = await response.json().catch(() => null);
    const message = body && typeof body === "object" && "message" in body && typeof body.message === "string"
        ? body.message
        : fallback;
    throw new Error(`${message} (${response.status})`);
}

export async function getLikedHomes(signal?: AbortSignal): Promise<LikedHome[]> {
    const response = await fetch(`${API_URL}/api/v1/homes/liked`, {
        headers: getAuthHeaders(),
        signal,
    });
    await checkResponse(response, i18n.t("homes.likes.loadFailed"));
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error(i18n.t("homes.likes.invalidResponse"));
    return data as LikedHome[];
}

export async function likeHome(homeId: number): Promise<void> {
    const response = await fetch(`${API_URL}/api/v1/homes/${homeId}/like`, {
        method: "POST",
        headers: getAuthHeaders(),
    });
    await checkResponse(response, i18n.t("homes.likes.likeFailed"));
}

export async function unlikeHome(homeId: number): Promise<void> {
    const response = await fetch(`${API_URL}/api/v1/homes/${homeId}/like`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    await checkResponse(response, i18n.t("homes.likes.unlikeFailed"));
}

export function homeImageUrl(path?: string | null): string | undefined {
    if (!path) return undefined;
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return `${API_URL}${path.startsWith("/") ? "" : "/"}${path}`;
}
