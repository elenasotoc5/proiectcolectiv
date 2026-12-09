import type en from "../en/availability";
import type { Messages } from "../types";

const availability: Messages<typeof en> = {
    title: "Disponibilitate",
    loadFailedWithStatus: "Nu am putut încărca {{label}} ({{status}}).",
    loadFailed: "Nu am putut încărca {{label}}.",
    labelAvailability: "disponibilitatea",
    labelReserved: "datele rezervate",
    selectBoth: "Selectează atât data de început, cât și data de final.",
    endAfterStart: "Data de final trebuie să fie după data de început.",
    includesReserved: "Intervalul selectat include date rezervate.",
    addFailedWithStatus: "Nu am putut adăuga disponibilitatea ({{status}}).",
    addFailed: "Nu am putut adăuga disponibilitatea.",
    removeFailedWithStatus: "Nu am putut elimina disponibilitatea ({{status}}).",
    removeFailed: "Nu am putut elimina disponibilitatea.",
    loading: "Se încarcă disponibilitatea...",
    legendAvailable: "Disponibil",
    legendReserved: "Rezervat",
    selectedDates: "Date selectate",
    selectEndDate: "{{from}} - Selectează data de final",
    selectStartAndEnd: "Selectează o dată de început și una de final",
    add: "Adaugă disponibilitate",
    availablePeriods: "Perioade disponibile",
    loadingAvailable: "Se încarcă perioadele disponibile...",
    noneAvailable: "Nu există date disponibile.",
    removeLabel: "Elimină disponibilitatea din {{from}} până în {{to}}",
    reservedPeriods: "Perioade rezervate",
    loadingReserved: "Se încarcă perioadele rezervate...",
};

export default availability;
