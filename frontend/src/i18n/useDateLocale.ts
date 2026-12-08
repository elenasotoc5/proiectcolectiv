import { enUS, ro } from "react-day-picker/locale";
import { useTranslation } from "react-i18next";

type DayPickerLocale = typeof enUS;

// react-day-picker locales extend the date-fns ones with translated calendar labels
// (month navigation, day buttons), so they work for both date-fns and <Calendar>.
const dateLocales: Record<string, DayPickerLocale> = {
    en: enUS,
    ro,
};

export function getDateLocale(language: string | undefined): DayPickerLocale {
    return dateLocales[(language ?? "en").split("-")[0]] ?? enUS;
}

export function useDateLocale(): DayPickerLocale {
    const { i18n } = useTranslation();
    return getDateLocale(i18n.resolvedLanguage ?? i18n.language);
}
