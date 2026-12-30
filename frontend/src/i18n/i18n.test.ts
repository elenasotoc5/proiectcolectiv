import { afterEach, describe, expect, it } from "vitest";

import i18n, { LANGUAGE_STORAGE_KEY } from "@/i18n";
import en from "./locales/en";
import ro from "./locales/ro";
import { errorText, LocalizedApiError, localizeApiError } from "./apiErrors";
import { validationMessage } from "./formValidation";
import { getDateLocale } from "./useDateLocale";

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ""): Map<string, string> {
    const result = new Map<string, string>();
    for (const [key, value] of Object.entries(tree)) {
        const path = prefix ? `${prefix}.${key}` : key;
        if (typeof value === "string") result.set(path, value);
        else for (const [k, v] of leaves(value, path)) result.set(k, v);
    }
    return result;
}

const placeholders = (text: string) => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();

afterEach(async () => {
    await i18n.changeLanguage("en");
});

describe("Romanian translations", () => {
    const enLeaves = leaves(en as unknown as Tree);
    const roLeaves = leaves(ro as unknown as Tree);

    it("cover every English key", () => {
        const missing = [...enLeaves.keys()].filter((key) => !roLeaves.has(key));
        expect(missing).toEqual([]);
    });

    it("have no empty values", () => {
        // Empty on purpose: Romanian word order puts the whole phrase before the brand name.
        const intentionallyEmpty = new Set(["landing.how.titleAfter"]);
        const empty = [...roLeaves].filter(([key, value]) => !value.trim() && !intentionallyEmpty.has(key)).map(([key]) => key);
        expect(empty).toEqual([]);
    });

    it("keep the same interpolation placeholders as English", () => {
        const mismatched = [...enLeaves]
            .filter(([key, value]) => roLeaves.has(key) && placeholders(value).join() !== placeholders(roLeaves.get(key)!).join())
            .map(([key]) => key);
        expect(mismatched).toEqual([]);
    });
});

describe("language switching", () => {
    it("translates text, remembers the choice and updates the document language", async () => {
        expect(i18n.t("common.cancel")).toBe("Cancel");

        await i18n.changeLanguage("ro");

        expect(i18n.t("common.cancel")).toBe("Anulează");
        expect(document.documentElement.lang).toBe("ro");
        expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("ro");
    });

    it("resolves regional Romanian to ro", async () => {
        await i18n.changeLanguage("ro-RO");
        expect(i18n.resolvedLanguage).toBe("ro");
        expect(i18n.t("chat.send")).toBe(ro.chat.send);
    });
});

describe("localizeApiError", () => {
    it("translates known login, registration and swap request errors", async () => {
        await i18n.changeLanguage("ro");

        expect(localizeApiError("Invalid email or password", "x")).toBe(ro.apiErrors.invalidCredentials);
        expect(localizeApiError("Email is already registered", "x")).toBe(ro.apiErrors.emailAlreadyRegistered);
        expect(localizeApiError("You already have a pending request for this home", "x")).toBe(ro.apiErrors.duplicatePendingRequest);
        expect(localizeApiError("Authentication required.", "x")).toBe(ro.apiErrors.authenticationRequired);
        expect(localizeApiError("You can have at most 5 pending swap requests at a time", "x"))
            .toBe("Poți avea cel mult 5 cereri de schimb în așteptare în același timp.");
        expect(localizeApiError("Guest count must be at least 1", "x")).toBe(ro.apiErrors.guestCountMin);
        expect(localizeApiError("Guest count cannot exceed the home's capacity of 4", "x"))
            .toBe("Numărul de oaspeți nu poate depăși capacitatea locuinței de 4.");
    });

    it("uses the localized fallback for unknown messages outside English", async () => {
        await i18n.changeLanguage("ro");
        expect(localizeApiError("email: must be a well-formed email address", "Înregistrarea a eșuat.")).toBe("Înregistrarea a eșuat.");
        expect(localizeApiError(undefined, "Înregistrarea a eșuat.")).toBe("Înregistrarea a eșuat.");
    });

    it("keeps unknown API text in English", () => {
        expect(localizeApiError("Something specific happened", "fallback")).toBe("Something specific happened");
        expect(localizeApiError("Invalid email or password", "fallback")).toBe(en.apiErrors.invalidCredentials);
    });

    it("re-translates a LocalizedApiError when the language changes", async () => {
        const error = new LocalizedApiError("Only pending swap requests can be cancelled", () => i18n.t("swaps.api.cancelFailed"), 409);
        expect(error.message).toBe(en.apiErrors.onlyPendingCancel);

        await i18n.changeLanguage("ro");

        expect(error.message).toBe(ro.apiErrors.onlyPendingCancel);
    });
});

describe("errorText", () => {
    it("translates browser network errors such as \"Failed to fetch\"", async () => {
        await i18n.changeLanguage("ro");
        expect(errorText(new TypeError("Failed to fetch"), "fallback")).toBe(ro.apiErrors.networkError);
        expect(errorText(new TypeError("NetworkError when attempting to fetch resource."), "fallback")).toBe(ro.apiErrors.networkError);
        await i18n.changeLanguage("en");
        expect(errorText(new TypeError("Load failed"), "fallback")).toBe(en.apiErrors.networkError);
    });

    it("keeps already translated messages and falls back when there is none", async () => {
        await i18n.changeLanguage("ro");
        expect(errorText(new Error(ro.explore.likeSaveFailed), "fallback")).toBe(ro.explore.likeSaveFailed);
        expect(errorText("not an error", ro.explore.unknownError)).toBe(ro.explore.unknownError);
    });
});

describe("form validation messages", () => {
    it("follow the selected language, not the browser's", async () => {
        const email = document.createElement("input");
        email.type = "email";
        email.required = true;

        await i18n.changeLanguage("ro");
        expect(validationMessage(email, i18n)).toBe(ro.common.validation.valueMissing);

        email.value = "not-an-email";
        expect(validationMessage(email, i18n)).toBe(ro.common.validation.typeMismatchEmail);

        await i18n.changeLanguage("en");
        expect(validationMessage(email, i18n)).toBe(en.common.validation.typeMismatchEmail);
    });

    it("replace the native bubble text when a form is validated", async () => {
        await i18n.changeLanguage("ro");
        const form = document.createElement("form");
        const input = document.createElement("input");
        input.required = true;
        form.append(input);
        document.body.append(form);

        expect(form.checkValidity()).toBe(false);
        expect(input.validationMessage).toBe(ro.common.validation.valueMissing);

        input.value = "ok";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        expect(input.validity.valid).toBe(true);
        form.remove();
    });
});

describe("calendar locale", () => {
    it("provides Romanian navigation labels", () => {
        const labels = getDateLocale("ro").labels;
        expect(labels?.labelNext).toBe("Mergi la luna următoare");
        expect(labels?.labelPrevious).toBe("Mergi la luna anterioară");
        expect(getDateLocale("en").labels?.labelNext).not.toBe(labels?.labelNext);
    });
});
