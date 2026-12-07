import type en from "../en/photos";
import type { Messages } from "../types";

const photos: Messages<typeof en> = {
    uploadFailedWithStatus: "Încărcarea fotografiei a eșuat ({{status}}).",
    loadFailedWithStatus: "Nu am putut încărca fotografiile ({{status}}).",
    loadFailed: "Nu am putut încărca fotografiile.",
    selectedPhotoAlt: "Fotografia selectată {{n}}",
    removeFile: "Elimină {{name}}",
    invalidType: "Sunt permise doar imagini JPEG, PNG și WebP.",
    tooLarge: "Fiecare imagine trebuie să aibă cel mult 5 MB.",
    tooMany: "Maximum {{max}} fotografii pentru o locuință.",
    homePhotos: "Fotografiile locuinței",
    counter: "{{count}}/{{max}} fotografii · maximum 5 MB fiecare",
    selectMultiple: "Selectează mai multe fotografii",
    formats: "JPEG, PNG sau WebP",
    updateFailedWithStatus: "Nu am putut actualiza fotografia ({{status}}).",
    updateFailed: "Nu am putut actualiza fotografia.",
    manage: "Gestionează fotografiile",
    loading: "Se încarcă fotografiile...",
    showCoverOnly: "Arată doar coperta",
    viewAll_one: "Vezi {{count}} fotografie",
    viewAll_few: "Vezi toate cele {{count}} fotografii",
    viewAll_other: "Vezi toate cele {{count}} de fotografii",
    homePhotoAlt: "Fotografia locuinței {{n}}",
    cover: "Copertă",
    setAsCover: "Setează ca copertă",
    remove: "Elimină",
    coverAlt: "Coperta locuinței",
    noPhotos: "Nu au fost adăugate încă fotografii.",
    galleryLabel: "Galeria foto a locuinței",
    previous: "Anterioara",
    next: "Următoarea",
};

export default photos;
