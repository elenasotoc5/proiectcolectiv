import i18n from "i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";
import en from "./locales/en";
import ro from "./locales/ro";
import { installFormValidationMessages } from "./formValidation";

export const SUPPORTED_LANGUAGES = ["en", "ro"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const LANGUAGE_STORAGE_KEY = "lifeswap.language";

export const resources = {
    en: { translation: en },
    ro: { translation: ro },
} as const;

void i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources,
        fallbackLng: "en",
        supportedLngs: SUPPORTED_LANGUAGES,
        nonExplicitSupportedLngs: true,
        load: "languageOnly",
        interpolation: {
            escapeValue: false,
        },
        detection: {
            order: ["localStorage", "navigator"],
            lookupLocalStorage: LANGUAGE_STORAGE_KEY,
            caches: ["localStorage"],
        },
        returnNull: false,
    });

const syncDocumentLanguage = (lng: string) => {
    if (typeof document !== "undefined") {
        document.documentElement.lang = lng.split("-")[0];
    }
};

syncDocumentLanguage(i18n.resolvedLanguage ?? i18n.language ?? "en");
i18n.on("languageChanged", syncDocumentLanguage);

if (typeof document !== "undefined") {
    installFormValidationMessages(i18n);
}

export default i18n;
