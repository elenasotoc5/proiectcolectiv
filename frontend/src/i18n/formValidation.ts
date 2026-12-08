import type { i18n as I18n } from "i18next";

type ValidatableElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

function isValidatable(target: EventTarget | null): target is ValidatableElement {
    return (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
    );
}

/** The message for the first failing native constraint of `element`, in the selected language. */
export function validationMessage(element: ValidatableElement, i18n: I18n): string {
    const { validity } = element;
    const t = (key: string, options?: Record<string, unknown>) =>
        i18n.t(`common.validation.${key}` as never, options as never) as unknown as string;
    const type = element instanceof HTMLInputElement ? element.type : "";
    const length = "value" in element ? element.value.length : 0;

    if (validity.valueMissing) {
        if (element instanceof HTMLSelectElement) return t("valueMissingSelect");
        if (type === "checkbox" || type === "radio") return t("valueMissingCheckbox");
        return t("valueMissing");
    }
    if (validity.typeMismatch) {
        if (type === "email") return t("typeMismatchEmail");
        if (type === "url") return t("typeMismatchUrl");
        return t("typeMismatch");
    }
    if (validity.badInput) return t("badInput");
    if (validity.tooShort) return t("tooShort", { min: (element as HTMLInputElement).minLength, length });
    if (validity.tooLong) return t("tooLong", { max: (element as HTMLInputElement).maxLength, length });
    if (validity.rangeUnderflow) return t("rangeUnderflow", { min: (element as HTMLInputElement).min });
    if (validity.rangeOverflow) return t("rangeOverflow", { max: (element as HTMLInputElement).max });
    if (validity.stepMismatch) return t("stepMismatch");
    if (validity.patternMismatch) return element.title || t("patternMismatch");
    return "";
}

/**
 * Replaces the browser's native constraint-validation bubbles (which follow the browser's
 * language) with messages in the app's selected language, for every form in the document.
 */
export function installFormValidationMessages(i18n: I18n, root: Document = document): () => void {
    const onInvalid = (event: Event) => {
        const element = event.target;
        if (!isValidatable(element)) return;
        element.setCustomValidity("");
        if (!element.validity.valid) element.setCustomValidity(validationMessage(element, i18n));
    };
    const onEdit = (event: Event) => {
        if (isValidatable(event.target)) event.target.setCustomValidity("");
    };

    root.addEventListener("invalid", onInvalid, true);
    root.addEventListener("input", onEdit, true);
    root.addEventListener("change", onEdit, true);
    return () => {
        root.removeEventListener("invalid", onInvalid, true);
        root.removeEventListener("input", onEdit, true);
        root.removeEventListener("change", onEdit, true);
    };
}
