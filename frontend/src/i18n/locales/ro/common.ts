import type en from "../en/common";
import type { Messages } from "../types";

const common: Messages<typeof en> = {
    appName: "LifeSwap",
    logoAlt: "Logo LifeSwap",
    back: "Înapoi",
    cancel: "Anulează",
    close: "Închide",
    save: "Salvează",
    saving: "Se salvează...",
    loading: "Se încarcă...",
    retry: "Încearcă din nou",
    logout: "Deconectare",
    genericError: "Ceva nu a funcționat. Te rugăm să încerci din nou mai târziu.",
    comingSoon: "Această secțiune va fi disponibilă în curând.",
    dateFormats: {
        monthDay: "d MMM",
        weekdayMonthDay: "EEE, d MMM",
        weekdayMonthDayYear: "EEE, d MMM yyyy",
        longWeekdayMonthDay: "EEEE, d MMM",
        longWeekdayMonthDayYear: "EEEE, d MMM yyyy",
    },
    language: {
        label: "Limbă",
        names: {
            en: "English",
            ro: "Română",
        },
    },
};

export default common;
