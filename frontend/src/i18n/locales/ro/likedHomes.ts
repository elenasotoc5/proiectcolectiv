import type en from "../en/likedHomes";
import type { Messages } from "../types";

const likedHomes: Messages<typeof en> = {
    subtitle: "Locuințele pe care le-ai salvat în timp ce explorai.",
    loading: "Se încarcă locuințele apreciate...",
    emptyTitle: "Nu ai apreciat încă nicio locuință.",
    emptyDescription: "Explorează anunțurile și salvează-le pe cele care îți plac.",
    savedCount_one: "{{count}} salvată",
    savedCount_few: "{{count}} salvate",
    savedCount_other: "{{count}} salvate",
    unlike: "Nu mai aprecia",
};

export default likedHomes;
