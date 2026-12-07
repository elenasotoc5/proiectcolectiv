import { enUS, ro } from "date-fns/locale";
import type { Locale } from "date-fns";
import { useTranslation } from "react-i18next";

const dateLocales: Record<string, Locale> = {
    en: enUS,
    ro,
};

export function getDateLocale(language: string | undefined): Locale {
    return dateLocales[(language ?? "en").split("-")[0]] ?? enUS;
}

export function useDateLocale(): Locale {
    const { i18n } = useTranslation();
    return getDateLocale(i18n.resolvedLanguage ?? i18n.language);
}
