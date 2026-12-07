import type en from "../en/counties";
import type { Messages } from "../types";

const counties: Messages<typeof en> = {
    mapLoadFailed: "Nu am putut încărca harta județelor din România.",
    invalidMapData: "Datele hărții județelor sunt invalide.",
    mapIncomplete: "Datele hărții nu corespund tuturor celor 42 de unități administrative din România.",
    mapGenericError: "Nu am putut încărca harta.",
    selectPreferred: "Selectează județele preferate din România",
    selectedCount: "{{count}} selectate",
    loadingMap: "Se încarcă harta...",
    mapLabel: "Hartă interactivă a județelor din România",
    countySelected: "{{name}}, selectat",
    countyNotSelected: "{{name}}, neselectat",
    clickHint: "Apasă pe un județ pentru a-l selecta sau elimina. Modificările nu se salvează automat.",
    attribution: "Limite administrative: geo-spatial.org (ANCPI / INS), CC BY-SA 4.0. Mirror: Fundația Națională pentru Tineret.",
};

export default counties;
