import type en from "../en/terms";
import type { Messages } from "../types";

const terms: Messages<typeof en> = {
    link: "Termeni și condiții",
    title: "Termeni și condiții",
    version: "Versiunea {{version}}",
    intro: "Te rugăm să citești aceste reguli înainte de a aranja un schimb de locuințe prin LifeSwap.",
    back: "Înapoi",
    backToApp: "Înapoi la LifeSwap",
    acceptPrefix: "Am citit și sunt de acord cu",
    acceptSuffix: ".",
    mustAccept: "Trebuie să accepți Termenii și condițiile pentru a te înregistra.",
    sections: {
        about: {
            title: "1. Despre LifeSwap",
            body: "LifeSwap îi ajută pe membri să descopere și să aranjeze schimburi de locuințe. Platforma pune membrii în legătură; fiecare schimb se stabilește direct între persoanele implicate.",
        },
        account: {
            title: "2. Contul tău",
            body: "Trebuie să furnizezi informații corecte despre cont și anunț, să îți păstrezi datele de autentificare în siguranță și să actualizezi prompt informațiile care se schimbă. Ești responsabil pentru activitatea desfășurată prin contul tău.",
        },
        arranging: {
            title: "3. Aranjarea unui schimb",
            body: "Înainte de a confirma un schimb, discută direct cu celălalt membru datele, accesul, aranjamentele din locuință, așteptările și orice restricții. Nu considera un schimb confirmat până când ambii membri nu au convenit clar asupra detaliilor.\n\nOferă doar o locuință pe care ai dreptul să o pui la dispoziție. Nu prezenta greșit starea, disponibilitatea, facilitățile acesteia sau dreptul tău de a găzdui.",
        },
        responsibilities: {
            title: "4. Responsabilitățile membrilor",
            body: "Tratează-i pe ceilalți membri cu respect, comunică clar și respectă aranjamentele convenite. Nu folosi LifeSwap pentru activități ilegale, frauduloase, discriminatorii sau înșelătoare ori pentru a hărțui sau pune în pericol alte persoane.",
        },
        caring: {
            title: "5. Grija față de locuință",
            body: "Oaspeții trebuie să folosească locuința cu grijă, să urmeze instrucțiunile rezonabile ale gazdei, să respecte vecinii și spațiile comune și să lase proprietatea într-o stare rezonabil de curată. Gazdele trebuie să ofere instrucțiuni corecte și să pună la dispoziție locuința convenită în starea descrisă.\n\nAnunță-l prompt pe celălalt membru despre daune, probleme de siguranță sau alte probleme neprevăzute. Nu face modificări neautorizate proprietății și nu permite șederea unor oaspeți neconveniți.",
        },
        changes: {
            title: "6. Modificări și anulări",
            body: "Dacă planurile se schimbă, contactează-l pe celălalt membru cât mai curând posibil. Orice modificare sau anulare trebuie discutată și confirmată de ambii membri. Asigură-te că așteptările privind anularea sunt clare înainte de a aranja un schimb.",
        },
        platform: {
            title: "7. Utilizarea platformei",
            body: "Folosește LifeSwap doar în scopul pentru care a fost creat, schimbul de locuințe. Nu încerca să perturbi, să folosești abuziv sau să obții acces neautorizat la platformă și nu publica conținut sau informații pe care nu ai dreptul să le distribui.\n\nLifeSwap oferă instrumente care îi ajută pe membri să se conecteze, dar nu inspectează fiecare locuință și nu verifică independent fiecare membru sau anunț. Membrii ar trebui să pună întrebări și să ia decizii informate.",
        },
        updates: {
            title: "8. Actualizări ale acestor termeni",
            body: "Putem actualiza acești Termeni și condiții pe măsură ce serviciul se schimbă. Versiunea afișată pe această pagină identifică termenii prezentați la înregistrare. Dacă o actualizare viitoare necesită o nouă acceptare, îți vom cere să o revizuiești.",
        },
    },
};

export default terms;
