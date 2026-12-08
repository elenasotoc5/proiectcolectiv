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
    validation: {
        valueMissing: "Te rugăm să completezi acest câmp.",
        valueMissingSelect: "Te rugăm să selectezi o opțiune.",
        valueMissingCheckbox: "Te rugăm să bifezi această căsuță pentru a continua.",
        typeMismatchEmail: "Te rugăm să introduci o adresă de email validă.",
        typeMismatchUrl: "Te rugăm să introduci un URL valid.",
        typeMismatch: "Te rugăm să introduci o valoare validă.",
        tooShort: "Te rugăm să folosești cel puțin {{min}} caractere (acum {{length}}).",
        tooLong: "Te rugăm să folosești cel mult {{max}} caractere (acum {{length}}).",
        rangeUnderflow: "Valoarea trebuie să fie cel puțin {{min}}.",
        rangeOverflow: "Valoarea trebuie să fie cel mult {{max}}.",
        stepMismatch: "Te rugăm să introduci o valoare validă.",
        patternMismatch: "Te rugăm să respecți formatul cerut.",
        badInput: "Te rugăm să introduci un număr valid.",
    },
    a11y: {
        close: "Închide",
        scrollToEnd: "Derulează la final",
        scrollToStart: "Derulează la început",
        loading: "Se încarcă",
        previousSlide: "Imaginea anterioară",
        nextSlide: "Imaginea următoare",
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
