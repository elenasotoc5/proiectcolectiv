import type en from "../en/homeDetails";
import type { Messages } from "../types";

const homeDetails: Messages<typeof en> = {
    backToExplore: "Înapoi la Explorează",
    notFound: "Locuința nu a fost găsită.",
    loadFailedWithStatus: "Nu am putut încărca locuința ({{status}}).",
    loadFailed: "Nu am putut încărca locuința.",
    loading: "Se încarcă detaliile locuinței...",
    editHome: "Editează locuința",
    delete: "Șterge",
    verifiedListing: "Anunț verificat",
    entireSpace: "Spațiu întreg, amenajat pentru un sejur confortabil.",
    capacityFor_one: "Capacitate pentru {{count}} oaspete",
    capacityFor_few: "Capacitate pentru {{count}} oaspeți",
    capacityFor_other: "Capacitate pentru {{count}} de oaspeți",
    spacious: "Spațiu generos, ideal pentru călători singuri sau grupuri.",
    about: "Despre acest loc",
    offers: "Ce oferă acest loc",
    noAmenities: "Nu sunt listate facilități pentru această locuință.",
    summary: "Rezumatul proprietății",
    propertyType: "Tipul proprietății",
    maxGuests: "Număr maxim de oaspeți",
    fullAddress: "Adresa completă (doar pentru proprietar)",
    requestPending: "Cerere în așteptare",
    requestSwap: "Solicită schimb",
    pendingCount_one: "Cerere de schimb în așteptare",
    pendingCount_few: "{{count}} cereri de schimb în așteptare",
    pendingCount_other: "{{count}} de cereri de schimb în așteptare",
    offering: " · oferind {{title}}",
    waiting: "Se așteaptă ca proprietarul să accepte sau să respingă cererea. Poți trimite o nouă cerere pentru această locuință după ce primești un răspuns.",
    propose: "Propune un schimb de 7 zile cu locuința ta",
    messageOwner: "Scrie-i proprietarului",
};

export default homeDetails;
