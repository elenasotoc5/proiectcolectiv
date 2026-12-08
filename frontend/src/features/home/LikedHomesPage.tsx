import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import { ArrowUpRight, Heart, Home as House, Loader2, MapPin, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
    getLikedHomes,
    homeImageUrl,
    unlikeHome,
    type LikedHome,
} from "@/features/home/homeLikesApi";
import "./LikedHomesPage.css";
import { errorText } from "@/i18n/apiErrors";

type Props = {
    onViewHome?: (homeId: number) => void;
    onExplore?: () => void;
};

export default function LikedHomesPage({ onViewHome, onExplore }: Props) {
    const { t } = useTranslation();
    const [homes, setHomes] = useState<LikedHome[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [removingId, setRemovingId] = useState<number | null>(null);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError("");
        getLikedHomes(controller.signal)
            .then((data) => { if (!controller.signal.aborted) setHomes(data); })
            .catch((err: unknown) => {
                if (!controller.signal.aborted) {
                    setError(errorText(err, i18n.t("homes.likes.loadFailed")));
                }
            })
            .finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, []);

    async function removeLike(homeId: number) {
        setRemovingId(homeId);
        setError("");
        try {
            await unlikeHome(homeId);
            setHomes((current) => current.filter((home) => home.id !== homeId));
        } catch (err) {
            setError(errorText(err, t("homes.likes.unlikeFailed")));
        } finally {
            setRemovingId(null);
        }
    }

    return (
        <main className="liked-homes-page mx-auto max-w-6xl space-y-6 px-6 py-8">
            <header className="liked-homes-header">
                <div className="liked-homes-heading">
                    <span className="liked-homes-heading-icon"><Heart className="size-5" /></span>
                    <div>
                        <h1>{t("nav.likedHomes")}</h1>
                        <p>{t("likedHomes.subtitle")}</p>
                    </div>
                </div>
                <span className="liked-homes-count"><Heart className="size-4" />{t("likedHomes.savedCount", { count: homes.length })}</span>
            </header>

            {error && <p role="alert" className="liked-homes-error rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{error}</p>}

            {loading ? (
                <div className="liked-homes-loading flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="size-5 animate-spin" /> {t("likedHomes.loading")}
                </div>
            ) : homes.length === 0 ? (
                <Card className="liked-homes-empty-card">
                    <CardContent className="liked-homes-empty flex flex-col items-center gap-4 py-12 text-center">
                        <span className="liked-homes-empty-icon"><Heart className="size-7" /></span>
                        <div><p className="font-semibold">{t("likedHomes.emptyTitle")}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{t("likedHomes.emptyDescription")}</p></div>
                        {onExplore && <Button onClick={onExplore} className="liked-homes-explore-button">{t("nav.explore")} <ArrowUpRight className="size-4" /></Button>}
                    </CardContent>
                </Card>
            ) : (
                <div className="liked-homes-grid grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    {homes.map((home) => {
                        const image = homeImageUrl(home.primaryPhotoUrl);
                        return (
                            <Card key={home.id} className={`liked-home-card overflow-hidden pt-0 ${removingId === home.id ? "is-removing" : ""}`}>
                                <div className="liked-home-image">
                                    {image ? <img src={image} alt={home.title} /> : (
                                        <div className="liked-home-no-photo"><House className="size-8" /><span>{t("homes.noPhoto")}</span></div>
                                    )}
                                    <span className="liked-home-image-heart"><Heart className="size-4 fill-current" /></span>
                                </div>
                                <CardContent className="liked-home-content space-y-3">
                                    <h2 className="liked-home-title">{home.title}</h2>
                                    <p className="liked-home-location flex items-center gap-2 text-sm text-muted-foreground">
                                        <MapPin className="size-4" /> {home.city}{home.county ? `, ${home.county}` : ""}
                                    </p>
                                    {home.guestCapacity != null && (
                                        <p className="liked-home-capacity flex items-center gap-2 text-sm text-muted-foreground">
                                            <Users className="size-4" /> {t("homes.upToGuests", { count: home.guestCapacity })}
                                        </p>
                                    )}
                                    <div className="liked-home-actions flex gap-2 pt-2">
                                        {onViewHome && (
                                            <Button variant="outline" className="liked-home-view-button flex-1" onClick={() => onViewHome(home.id)}>
                                                {t("homes.viewDetails")} <ArrowUpRight className="size-4" />
                                            </Button>
                                        )}
                                        <Button
                                            variant="outline"
                                            className="liked-home-unlike-button flex-1"
                                            disabled={removingId === home.id}
                                            onClick={() => void removeLike(home.id)}
                                        >
                                            {removingId === home.id ? <Loader2 className="size-4 animate-spin" /> : <Heart className="size-4 fill-current" />}
                                            {t("likedHomes.unlike")}
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            )}
        </main>
    );
}
