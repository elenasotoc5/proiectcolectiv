import type en from "../en/landing";
import type { Messages } from "../types";

const landing: Messages<typeof en> = {
    homeLinkLabel: "Pagina principală LifeSwap",
    mainNavigation: "Navigare principală",
    nav: {
        home: "Acasă",
        howItWorks: "Cum funcționează",
        benefits: "Beneficii",
        about: "Despre",
    },
    signIn: "Autentificare",
    register: "Înregistrare",
    hero: {
        eyebrow: "Schimbul de locuințe, simplificat",
        titleLine1: "Nu doar vizita.",
        titleLine2: "Trăiește undeva nou.",
        description:
            "Schimbă locuința, descoperă rutinele locale și trăiește viața de zi cu zi într-un alt oraș. Trăiește ca un localnic, nu ca un turist.",
        getStarted: "Începe acum",
        seeHowItWorks: "Vezi cum funcționează",
        caption: "Descoperă un mod mai personal de a călători",
    },
    benefitsLabel: "Beneficiile LifeSwap",
    benefits: {
        swap: {
            title: "Schimbi, nu plătești",
            description: "Locuiește în case reale prin schimburi de locuințe cu adevărat valoroase.",
        },
        local: {
            title: "Trăiește ca un localnic",
            description: "Descoperă rutinele locale și trăiește fiecare oraș autentic.",
        },
        community: {
            title: "O comunitate de încredere",
            description: "Conectează-te cu oameni care prețuiesc schimburile atente și respectuoase.",
        },
    },
    how: {
        kicker: "Un mod simplu de a face schimb",
        titleBefore: "Cum funcționează",
        titleAfter: "",
        description: "Un mod simplu, sigur și flexibil de a descoperi un loc nou.",
        learnMore: "Află mai multe",
        steps: {
            profile: {
                title: "Creează-ți profilul",
                description: "Adaugă-ți locuința, încarcă fotografii și spune comunității ce o face specială.",
            },
            match: {
                title: "Găsește o potrivire",
                description: "Descoperă locuințe și conectează-te cu oameni din locurile pe care ți-ar plăcea să le vizitezi.",
            },
            swap: {
                title: "Fă schimbul și bucură-te",
                description: "Stabiliți schimbul și bucură-te de un loc nou ca și cum ai locui acolo.",
            },
        },
    },
    about: {
        kicker: "Mai mult decât un loc de cazare",
        titleLine1: "Călătorește altfel.",
        titleLine2: "Simte-te ca acasă.",
        description:
            "LifeSwap aduce oamenii împreună prin locuințele lor. Schimbă experiența obișnuită de turist cu șansa de a descoperi o destinație prin ochii cuiva care o numește acasă.",
        join: "Alătură-te comunității",
        imageAlt: "Cabană alpină frumoasă lângă un lac de munte",
    },
    footer: "Descoperă sentimentul de apartenență, oriunde ai merge.",
};

export default landing;
