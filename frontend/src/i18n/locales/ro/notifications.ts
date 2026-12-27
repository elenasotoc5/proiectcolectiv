import type en from "../en/notifications";
import type { Messages } from "../types";

const notifications: Messages<typeof en> = {
    title: "Notificări",
    unread: "Notificări necitite ({{count}})",
    markRead: "Marchează ca citită",
    markAll: "Marchează toate ca citite",
    empty: "Nu ai încă notificări.",
    loading: "Se încarcă notificările…",
    loadError: "Nu s-au putut încărca notificările.",
    saveError: "Nu s-au putut marca notificările ca citite. Încearcă din nou.",
    retry: "Încearcă din nou",
    more: "Arată notificările mai vechi",
    HOME_LIKED: "Cineva ți-a apreciat locuința",
    MUTUAL_MATCH: "Ai o nouă potrivire reciprocă",
    SWAP_RECEIVED: "Ai primit o cerere de schimb",
    SWAP_ACCEPTED: "Cererea ta de schimb a fost acceptată",
    SWAP_REJECTED: "Cererea ta de schimb a fost respinsă",
    MESSAGE_RECEIVED: "Ai primit un mesaj nou",
};

export default notifications;
