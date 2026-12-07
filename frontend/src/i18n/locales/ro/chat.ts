import type en from "../en/chat";
import type { Messages } from "../types";

const chat: Messages<typeof en> = {
    loadConversationFailed: "Nu am putut încărca conversația",
    loadMessagesFailed: "Nu am putut încărca mesajele",
    sendFailed: "Nu am putut trimite mesajul",
    status: {
        connected: "Live",
        connecting: "Se conectează…",
        disconnected: "Offline",
    },
    you: "Tu",
    otherParticipant: "Celălalt participant",
    title: "Mesaje",
    loading: "Se încarcă mesajele...",
    liveStopped: "Actualizările în timp real s-au oprit. Reîncarcă pagina pentru a încerca din nou.",
    reconnecting: "Conexiunea s-a pierdut. Se reconectează… Poți trimite în continuare mesaje.",
    conversationLabel: "Conversație",
    noMessagesClosed: "Nu s-a schimbat niciun mesaj.",
    noMessages: "Niciun mesaj încă. Spune salut!",
    readOnly: "Această cerere de schimb este închisă, așa că conversația poate fi doar citită.",
    placeholder: "Scrie un mesaj…",
    messageLabel: "Mesaj",
    tooLong: "{{length}}/{{max}} caractere: scurtează mesajul pentru a-l putea trimite.",
    sendLabel: "Trimite mesajul",
    send: "Trimite",
};

export default chat;
