import type en from "../en/matches";
import type { Messages } from "../types";

const matches: Messages<typeof en> = {
    loadFailed: "Nu am putut încărca locuințele compatibile",
    invalidResponse: "Răspuns invalid pentru potriviri",
    compatibleDates: "Date compatibile",
    viewHome: "Vezi locuința",
    subtitle: "Locuințe cu preferințe reciproce și disponibilitate comună.",
    refresh: "Reîmprospătează potrivirile",
    errorTitle: "Nu am putut încărca potrivirile",
    loading: "Căutăm locuințe care se potrivesc preferințelor tale de schimb...",
    emptyTitle: "Căutăm parteneri de schimb compatibili",
    emptyDescription:
        "În acest moment nicio locuință nu se potrivește preferințelor tale de schimb și datelor disponibile. Pe măsură ce se alătură membri noi și disponibilitatea locuințelor se schimbă, partenerii de schimb compatibili vor apărea aici.",
    browseAll: "Răsfoiește toate locuințele",
    updatePreferences: "Actualizează preferințele",
    manageAvailability: "Gestionează disponibilitatea",
    compatibleHomesLabel: "Locuințe compatibile",
    count_one: "{{count}} locuință compatibilă",
    count_few: "{{count}} locuințe compatibile",
    count_other: "{{count}} de locuințe compatibile",
};

export default matches;
