import type en from "../en/homes";
import type { Messages } from "../types";

const homes: Messages<typeof en> = {
    upToGuests_one: "Până la {{count}} oaspete",
    upToGuests_few: "Până la {{count}} oaspeți",
    upToGuests_other: "Până la {{count}} de oaspeți",
    guests_one: "{{count}} oaspete",
    guests_few: "{{count}} oaspeți",
    guests_other: "{{count}} de oaspeți",
    moreCount: "încă {{count}}",
    noPhoto: "Fără fotografie",
    viewDetails: "Vezi detalii",
    homeowner: "Proprietar",
    location: "Locație",
    housingTypes: {
        entireApartment: "Apartament întreg",
        privateRoom: "Cameră privată în apartament comun",
        studio: "Garsonieră",
        houseVilla: "Casă / Vilă",
        townhouseLoft: "Casă înșiruită / Loft",
        suburbanHome: "Casă la periferie cu grădină",
    },
    amenities: {
        wifi: "Wi-Fi",
        kitchen: "Bucătărie",
        washingMachine: "Mașină de spălat",
        airConditioning: "Aer condiționat",
        heating: "Încălzire",
        parking: "Parcare",
        balcony: "Balcon",
        workspace: "Spațiu de lucru",
        tv: "TV",
        petFriendly: "Animale de companie acceptate",
    },
    hostActivities: {
        title: "Activitățile gazdei",
        subtitle: "Ce vei putea trăi în pielea gazdei",
        empty: "Această gazdă nu a adăugat încă nicio activitate.",
    },
    likes: {
        loadFailed: "Nu am putut încărca locuințele apreciate",
        likeFailed: "Nu am putut aprecia locuința",
        unlikeFailed: "Nu am putut elimina locuința apreciată",
        invalidResponse: "Răspuns invalid pentru locuințele apreciate",
        invalidMatchResponse: "Răspuns invalid pentru potrivirea reciprocă",
    },
};

export default homes;
