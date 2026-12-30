import i18n from "i18next";

// Keys are built at runtime, so they bypass i18next's typed-key checks.
const translate = (key: string, options?: Record<string, unknown>): string =>
    i18n.t(key as never, options as never) as unknown as string;

type ApiErrorKey = keyof typeof import("./locales/en/apiErrors").default;

/** Backend messages (English, as sent by the API) mapped to translation keys. Trailing dots are ignored. */
const EXACT: Record<string, ApiErrorKey> = {
    "Invalid email or password": "invalidCredentials",
    "Email is already registered": "emailAlreadyRegistered",
    "Invalid or expired verification token": "invalidVerificationToken",
    "Authentication required": "authenticationRequired",
    "Full authentication is required to access this resource": "authenticationRequired",
    "User not found": "userNotFound",
    "User ID is required": "userIdRequired",
    "Home not found": "homeNotFound",
    "Home ID is required": "homeIdRequired",
    "Swap request not found": "swapRequestNotFound",
    "Start date cannot be in the past": "startDateInPast",
    "Guest count must be at least 1": "guestCountMin",
    "You can only offer a home that you own": "offerOwnHomeOnly",
    "You cannot request a swap with your own home": "cannotSwapOwnHome",
    "Your home is not available for the selected period": "ownHomeUnavailable",
    "The requested home is not available for the selected period": "targetHomeUnavailable",
    "One of the homes is already reserved for these dates": "homeAlreadyReserved",
    "You already have a pending request for this home": "duplicatePendingRequest",
    "Only accepted swaps past their end date can be confirmed": "completionNotAllowed",
    "Only swap participants can perform this action": "participantsOnly",
    "You must verify your email before creating swap requests": "emailVerificationRequired",
    "Only the requester can cancel a swap request": "requesterOnlyCancel",
    "Only pending swap requests can be cancelled": "onlyPendingCancel",
    "Only the recipient can respond to a swap request": "recipientOnlyRespond",
    "Only pending swap requests can be processed": "onlyPendingProcess",
    "One of the homes is no longer listed": "homeNoLongerListed",
    "The exchange start date is in the past": "exchangeStartInPast",
    "A home is no longer available for these dates": "homeNoLongerAvailable",
    "This conversation is read-only because the swap request is closed": "conversationReadOnly",
    "Message content cannot be empty": "messageEmpty",
    "Cannot like your own home": "cannotLikeOwnHome",
    "Users can only have one home. Please update your existing home": "oneHomeOnly",
    "Please complete all required home details": "homeDetailsIncomplete",
    "You are not authorized to modify this home": "notHomeOwner",
    "You do not own this home": "notHomeOwner",
    "Availability period overlaps with an existing period": "availabilityOverlap",
    "Availability not found": "availabilityNotFound",
    "Availability not found for this home": "availabilityNotFound",
    "Start date and end date are required": "datesRequired",
    "End date must be after start date": "endBeforeStart",
    "The selected dates are already reserved": "datesAlreadyReserved",
    "Maximum 10 photos per home": "maxPhotos",
    "Photo not found": "photoNotFound",
    "Photo not found for this home": "photoNotFound",
    "Photo does not belong to this home": "photoNotFound",
    "Image file not found": "photoNotFound",
    "Please select an image": "selectImage",
    "Maximum file size is 5 MB": "fileTooLarge",
    "File size exceeds the maximum allowed limit of 5 MB": "fileTooLarge",
    "Only JPEG, PNG and WebP images are allowed": "unsupportedImage",
    "Invalid image path": "imageProcessingFailed",
    "Could not inspect image": "imageProcessingFailed",
    "Could not load image": "imageProcessingFailed",
    "Could not load Cloudinary image": "imageProcessingFailed",
    "Could not save image to Cloudinary": "imageUploadFailed",
    "Could not upload profile photo": "imageUploadFailed",
    "Could not remove profile photo": "photoRemoveFailed",
    "You can only change your own profile photo": "ownProfileOnly",
    "You are not authorized to modify another user's profile": "ownProfileOnly",
    "County identifier cannot be blank": "invalidCounty",
    "Only swap participants can leave reviews": "participantsOnly",
    "Reviews can only be submitted after a completed swap": "reviewAfterCompletion",
    "You have already reviewed this swap": "alreadyReviewed",
    "Rating must be between 1 and 5": "invalidRating",
    "Comment cannot exceed 1000 characters": "commentTooLong",
};

const PATTERNS: Array<[RegExp, ApiErrorKey, (match: RegExpMatchArray) => Record<string, string>]> = [
    [/^You can have at most (\d+) pending swap requests at a time$/, "tooManyPending", (m) => ({ max: m[1] })],
    [/^Guest count cannot exceed the home's capacity of (\d+)$/, "guestCountExceedsCapacity", (m) => ({ max: m[1] })],
    [/^Invalid county identifier(?: in preferences)?: .*$/, "invalidCounty", () => ({})],
    [/^Duplicate county entries in preferences are not allowed: .*$/, "duplicateCounty", () => ({})],
    [/^User not found with id: .*$/, "userNotFound", () => ({})],
];

/**
 * Turns an error message sent by the API into text in the selected language.
 * Known backend messages are translated; anything else (including field validation
 * summaries) falls back to `fallback`, unless the app is in English, where the
 * original API text is shown since it is already in the right language.
 */
export function localizeApiError(message: unknown, fallback: string): string {
    if (typeof message !== "string" || !message.trim()) return fallback;
    const normalized = message.trim().replace(/\.+$/, "");

    const key = EXACT[normalized];
    if (key) return translate(`apiErrors.${key}`);

    for (const [pattern, patternKey, params] of PATTERNS) {
        const match = normalized.match(pattern);
        if (match) return translate(`apiErrors.${patternKey}`, params(match));
    }

    const language = (i18n.resolvedLanguage ?? i18n.language ?? "en").split("-")[0];
    return language === "en" ? message.trim() : fallback;
}

/** Reads the machine-readable `code` of an API error body, if any. */
export function apiErrorCode(body: unknown): string | undefined {
    if (!body || typeof body !== "object") return undefined;
    const code = (body as Record<string, unknown>).code;
    return typeof code === "string" ? code : undefined;
}

/** Reads the `message`/`detail`/`error` text of an API error body. */
export function apiErrorText(body: unknown): string | undefined {
    if (!body || typeof body !== "object") return undefined;
    for (const key of ["message", "detail", "error"] as const) {
        const value = (body as Record<string, unknown>)[key];
        if (typeof value === "string" && value.trim()) return value;
    }
    return undefined;
}

/**
 * An API error whose `message` is translated each time it is read, so a message kept
 * on screen follows the selected language when the user switches it.
 */
export class LocalizedApiError extends Error {
    readonly status: number;
    readonly apiMessage: string | undefined;
    /** Machine-readable reason from the error response's `code` field, when the API sends one. */
    readonly code: string | undefined;
    private readonly fallback: () => string;

    constructor(apiMessage: string | undefined, fallback: () => string, status: number, code?: string) {
        super();
        this.name = "LocalizedApiError";
        this.apiMessage = apiMessage;
        this.fallback = fallback;
        this.status = status;
        this.code = code;
    }

    override get message(): string {
        return localizeApiError(this.apiMessage, this.fallback());
    }
}

/**
 * True for errors thrown by `fetch` itself when the request never reached the server
 * (offline, DNS, CORS, server down): browsers report these as a `TypeError` with an
 * English message such as "Failed to fetch" or "NetworkError when attempting to fetch resource".
 */
export function isNetworkError(error: unknown): boolean {
    return error instanceof TypeError && /fetch|network|load failed/i.test(error.message);
}

/**
 * The text to show for a caught error, in the selected language. Errors the app throws already
 * carry translated text; a failed `fetch` carries the browser's English message, which is replaced
 * with a translated one. Anything without a message gives `fallback`.
 */
export function errorText(error: unknown, fallback: string): string {
    if (isNetworkError(error)) return translate("apiErrors.networkError");
    if (error instanceof Error && error.message) return error.message;
    return fallback;
}

/** A producer for the text of `error` (read lazily, see {@link LocalizedApiError}), or `fallback`. */
export function errorMessageProducer(error: unknown, fallback: () => string): () => string {
    return () => errorText(error, fallback());
}
