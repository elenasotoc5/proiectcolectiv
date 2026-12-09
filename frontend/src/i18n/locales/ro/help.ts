import type en from "../en/help";
import type { Messages } from "../types";

const help: Messages<typeof en> = {
    backToHome: "Înapoi acasă",
    title: "Ajutor și întrebări frecvente",
    subtitle: "Află cum să îți listezi locuința, să găsești o potrivire și să organizezi un schimb de locuințe pe LifeSwap.",
    categories: {
        gettingStarted: {
            title: "Primii pași",
            howItWorks: {
                q: "Cum funcționează un schimb de locuințe pe LifeSwap?",
                a: "Tu și un alt proprietar vă înțelegeți să locuiți fiecare în casa celuilalt în aceeași perioadă de șapte zile. După ce găsești o locuință pe care vrei să o vizitezi, trimite proprietarului o cerere de schimb cu datele propuse.",
            },
            howToStart: {
                q: "Cum încep?",
                a: "Înregistrează-te, verifică-ți emailul și conectează-te. Adaugă un anunț și perioadele disponibile în Locuința mea, apoi alege destinațiile preferate în Profilul meu. Poți răsfoi anunțurile în Explorează locuințe și poți vedea schimburile sugerate în Potrivirile mele.",
            },
        },
        homeListings: {
            title: "Anunțuri de locuințe",
            addOrUpdate: {
                q: "Cum îmi adaug sau actualizez anunțul?",
                a: "Deschide Locuința mea și selectează Adaugă locuință. Introdu locația, descrierea, tipul locuinței și numărul de oaspeți, apoi salvează anunțul. Folosește Editează locuința pe un anunț existent pentru a-i actualiza detaliile și fotografiile.",
            },
            availability: {
                q: "Cum setez datele în care locuința mea este disponibilă?",
                a: "Deschide anunțul în Locuința mea și folosește calendarul de disponibilitate pentru a adăuga intervale de date. Ține aceste date la zi, astfel încât LifeSwap să poată sugera perioade în care ambele locuințe sunt disponibile.",
            },
        },
        matchingPreferences: {
            title: "Potriviri și preferințe",
            whatIsMatch: {
                q: "Ce face ca două locuințe să fie o potrivire?",
                a: "Potrivirile mele caută locuințe din județele tale preferate ai căror proprietari au selectat, la rândul lor, județul locuinței tale. Ambele locuințe trebuie să fie disponibile cel puțin șapte zile consecutive în aceeași perioadă.",
            },
            changeDestinations: {
                q: "Cum îmi schimb destinațiile preferate?",
                a: "În Profilul meu, deschide Destinații preferate pentru schimb. Selectează județele pe care vrei să le vizitezi folosind harta sau căsuțele de bifat, apoi alege Salvează modificările.",
            },
        },
        swapRequests: {
            title: "Cereri de schimb",
            send: {
                q: "Cum trimit o cerere de schimb?",
                a: "Deschide detaliile locuinței pe care vrei să o vizitezi și alege Solicită schimb. Selectează locuința pe care o oferi, dacă ți se cere, alege o dată de început în care ambele locuințe sunt disponibile pentru toate cele șapte zile, apoi selectează Trimite cererea.",
            },
            respond: {
                q: "Cum răspund la o cerere sau cum o anulez?",
                a: "Deschide Cererile mele de schimb pentru a vedea cererile trimise și primite. Deschide o cerere primită aflată în așteptare pentru a o accepta sau respinge. Poți anula și o cerere trimisă cât timp este încă în așteptare. Acceptarea unei cereri rezervă ambele locuințe pentru datele stabilite.",
            },
            complete: {
                q: "Cum marcăm un schimb ca finalizat?",
                a: "După data de final stabilită, fiecare participant poate deschide cererea acceptată în Cererile mele de schimb și poate selecta Confirmă finalizarea. Schimbul este marcat ca finalizat după ce ambii participanți confirmă.",
            },
        },
        accountManagement: {
            title: "Gestionarea contului",
            updateProfile: {
                q: "Cum îmi actualizez profilul?",
                a: "Deschide Profilul meu pentru a-ți edita datele personale, descrierea sau interesele. Salvează modificările când ai terminat.",
            },
            newVerification: {
                q: "Ce fac dacă am nevoie de un nou email de verificare?",
                a: "Pe pagina de conectare, alege Retrimite emailul de verificare. Introdu adresa de email cu care te-ai înregistrat și urmează linkul din noul email.",
            },
        },
    },
};

export default help;
