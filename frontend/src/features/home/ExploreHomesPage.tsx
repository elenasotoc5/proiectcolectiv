import { useState, useEffect, useRef } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useHomeLabels } from "@/features/home/homeLabels";
import {
    Compass,
    ArrowLeft,
    Loader2,
    AlertCircle,
    MapPin,
    Search,
    SlidersHorizontal,
    ChevronLeft,
    ChevronRight,
    Users,
    Heart,
    House,
    X,
    RotateCcw,
    Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useCounties, getCountyName } from "@/features/counties/counties";
import { getAuthHeaders } from "@/lib/auth";
import HomeDetailsPage from "./HomeDetailsPage";
import { HostActivitiesSummary, type HostActivity } from "./HostActivities";
import { getLikedHomes, homeImageUrl, likeHome, unlikeHome, type MutualHomeMatch } from "./homeLikesApi";
import "./ExploreHomesPage.css";
import { errorText } from "@/i18n/apiErrors";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

/** A grey placeholder image with `label` (already translated) written in the middle. */
function fallbackImageSrc(label: string): string {
    const text = label.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'><rect width='400' height='300' fill='#f1f5f9'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' font-family='sans-serif' font-size='15' fill='#94a3b8'>${text}</text></svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

const SWIPE_THRESHOLD = 110;
const ALL_COUNTIES_VALUE = "__all_counties__";

interface HomePhoto {
    id: number;
    url: string;
    isPrimary?: boolean;
}

interface HomeResponse {
    id: number;
    ownerId: number;
    title: string;
    city: string;
    county: string;
    address?: string;
    description: string;
    housingType: string;
    guestCapacity: number;
    amenities: string[];
    primaryPhotoUrl?: string;
    photos?: HomePhoto[];
    hostActivities?: HostActivity[];
}

interface TinderSwipeCardProps {
    home: HomeResponse;
    onSelect: (id: number) => void;
    onSwipe: (direction: "left" | "right", home: HomeResponse) => void;
    disabled?: boolean;
}

function TinderSwipeCard({ home, onSelect, onSwipe, disabled = false }: TinderSwipeCardProps) {
    const { t } = useTranslation();
    const { housingTypeLabel } = useHomeLabels();
    const [currentPhotoIdx, setCurrentPhotoIdx] = useState(0);
    const [photoList, setPhotoList] = useState<string[]>(() => {
        if (home.photos && home.photos.length > 0) {
            return home.photos.map((p) => `${API_URL}${p.url}`);
        }
        return home.primaryPhotoUrl ? [`${API_URL}${home.primaryPhotoUrl}`] : [];
    });
    const [brokenImage, setBrokenImage] = useState<string | null>(null);
    const [fetchedAllPhotos, setFetchedAllPhotos] = useState(false);

    // Stare pentru drag / swipe în stil Tinder
    const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [exitDirection, setExitDirection] = useState<"left" | "right" | null>(null);

    const startPosRef = useRef<{ x: number; y: number } | null>(null);
    const hasMovedRef = useRef(false);
    const swipeTimeoutRef = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(swipeTimeoutRef.current), []);

    useEffect(() => {
        setCurrentPhotoIdx(0);
        setDragOffset({ x: 0, y: 0 });
        setExitDirection(null);
        setPhotoList(
            home.photos && home.photos.length > 0
                ? home.photos.map((p) => `${API_URL}${p.url}`)
                : home.primaryPhotoUrl
                    ? [`${API_URL}${home.primaryPhotoUrl}`]
                    : []
        );
        setFetchedAllPhotos(false);
    }, [home]);

    useEffect(() => {
        if (fetchedAllPhotos || (home.photos && home.photos.length > 1)) return;
        let active = true;
        setFetchedAllPhotos(true);

        fetch(`${API_URL}/api/v1/homes/${home.id}/photos`, {
            headers: getAuthHeaders(),
        })
            .then((res) => (res.ok ? res.json() : null))
            .then((data: HomePhoto[] | null) => {
                if (active && data && data.length > 0) {
                    setPhotoList(data.map((p) => `${API_URL}${p.url}`));
                }
            })
            .catch(() => {
                // păstrăm poza principală dacă nu există alte poze
            });

        return () => {
            active = false;
        };
    }, [home.id, home.photos, fetchedAllPhotos]);

    const triggerSwipe = (direction: "left" | "right") => {
        if (exitDirection || disabled) return;
        setExitDirection(direction);
        setDragOffset({ x: direction === "right" ? 520 : -520, y: 25 });
        swipeTimeoutRef.current = window.setTimeout(() => {
            onSwipe(direction, home);
        }, 220);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (exitDirection || disabled) return;
        if ((e.target as HTMLElement).closest("[data-no-drag='true']")) return;

        e.currentTarget.setPointerCapture(e.pointerId);
        startPosRef.current = { x: e.clientX, y: e.clientY };
        hasMovedRef.current = false;
        setIsDragging(true);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isDragging || !startPosRef.current || exitDirection) return;
        const dx = e.clientX - startPosRef.current.x;
        const dy = e.clientY - startPosRef.current.y;

        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
            hasMovedRef.current = true;
        }

        setDragOffset({ x: dx, y: dy * 0.35 });
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!isDragging) return;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
        setIsDragging(false);
        startPosRef.current = null;

        if (dragOffset.x > SWIPE_THRESHOLD) {
            triggerSwipe("right");
        } else if (dragOffset.x < -SWIPE_THRESHOLD) {
            triggerSwipe("left");
        } else {
            setDragOffset({ x: 0, y: 0 });
        }
    };

    const handlePrevPhoto = (e: React.MouseEvent) => {
        e.stopPropagation();
        setCurrentPhotoIdx((prev) => (prev === 0 ? photoList.length - 1 : prev - 1));
    };

    const handleNextPhoto = (e: React.MouseEvent) => {
        e.stopPropagation();
        setCurrentPhotoIdx((prev) => (prev === photoList.length - 1 ? 0 : prev + 1));
    };

    const handleOpenDetails = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!hasMovedRef.current) {
            onSelect(home.id);
        }
    };

    const fallbackImage = fallbackImageSrc(t("explore.noImageAvailable"));
    const photoUrl = photoList[currentPhotoIdx];
    const activeImage = photoUrl && photoUrl !== brokenImage ? photoUrl : fallbackImage;
    const rotation = dragOffset.x * 0.06;
    const likeOpacity = Math.min(1, Math.max(0, (dragOffset.x - 25) / 85));
    const nopeOpacity = Math.min(1, Math.max(0, (-dragOffset.x - 25) / 85));

    return (
        <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
                transform: `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) rotate(${rotation}deg)`,
                transition: isDragging
                    ? "none"
                    : "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            className="explore-swipe-card relative w-full select-none touch-none cursor-grab active:cursor-grabbing"
        >
            <Card className="explore-home-card flex flex-col overflow-hidden rounded-3xl border bg-card shadow-xl shadow-black/5">
                {/* Zona foto cu săgeți de derulare și indicatoare LIKE / NOPE */}
                <div className="explore-home-photo relative h-72 w-full overflow-hidden bg-muted sm:h-96">
                    <img
                        src={activeImage}
                        alt={home.title}
                        draggable={false}
                        className="h-full w-full object-cover pointer-events-none"
                        onError={() => {
                            if (photoUrl) setBrokenImage(photoUrl);
                        }}
                    />

                    <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />

                    {/* Badge LIKE (dreapta) */}
                    {likeOpacity > 0 && (
                        <div
                            style={{ opacity: likeOpacity }}
                            className="pointer-events-none absolute top-5 left-5 z-20 rounded-xl border-4 border-emerald-500 bg-emerald-500/15 px-3.5 py-1 text-xl font-black tracking-wider text-emerald-400 -rotate-12 backdrop-blur-[2px]"
                        >
                            {t("explore.like")}
                        </div>
                    )}

                    {/* Badge NOPE (stânga) */}
                    {nopeOpacity > 0 && (
                        <div
                            style={{ opacity: nopeOpacity }}
                            className="pointer-events-none absolute top-5 right-5 z-20 rounded-xl border-4 border-rose-500 bg-rose-500/15 px-3.5 py-1 text-xl font-black tracking-wider text-rose-400 rotate-12 backdrop-blur-[2px]"
                        >
                            {t("explore.nope")}
                        </div>
                    )}

                    {photoList.length > 1 && (
                        <>
                            <button
                                type="button"
                                data-no-drag="true"
                                onClick={handlePrevPhoto}
                                aria-label={t("explore.previousPhoto")}
                                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 flex size-9 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md hover:bg-white hover:scale-105 transition-all"
                            >
                                <ChevronLeft className="size-4" />
                            </button>

                            <button
                                type="button"
                                data-no-drag="true"
                                onClick={handleNextPhoto}
                                aria-label={t("explore.nextPhoto")}
                                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 flex size-9 items-center justify-center rounded-full bg-white/90 text-slate-800 shadow-md hover:bg-white hover:scale-105 transition-all"
                            >
                                <ChevronRight className="size-4" />
                            </button>

                            <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
                                {photoList.slice(0, 6).map((_, idx) => (
                                    <button
                                        key={idx}
                                        type="button"
                                        data-no-drag="true"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setCurrentPhotoIdx(idx);
                                        }}
                                        aria-label={t("explore.photoN", { n: idx + 1 })}
                                        className={`h-1.5 rounded-full transition-all ${
                                            idx === currentPhotoIdx
                                                ? "w-4 bg-white"
                                                : "w-1.5 bg-white/60"
                                        }`}
                                    />
                                ))}
                            </div>
                        </>
                    )}

                    <span className="absolute top-3.5 left-3.5 rounded-full bg-background/90 backdrop-blur-sm px-3 py-1 text-xs font-semibold shadow-sm">
                        {housingTypeLabel(home.housingType)}
                    </span>

                    {photoList.length > 1 && (
                        <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-white">
                            {currentPhotoIdx + 1}/{photoList.length}
                        </span>
                    )}
                </div>

                {/* Detalii pe card */}
                <CardHeader className="explore-card-header space-y-2 p-5 pb-3 sm:p-6 sm:pb-3">
                    <div className="flex items-start justify-between gap-3">
                        <CardTitle
                            data-no-drag="true"
                            onClick={handleOpenDetails}
                            className="line-clamp-2 cursor-pointer text-xl font-bold tracking-tight transition-colors hover:text-primary sm:text-2xl"
                        >
                            {home.title}
                        </CardTitle>
                    </div>
                    <CardDescription className="flex items-center gap-1.5 text-xs font-medium">
                        <MapPin className="size-3.5 shrink-0 text-primary" />
                        {home.city}
                        {home.county ? `, ${getCountyName(home.county)}` : ""}
                    </CardDescription>
                </CardHeader>

                <CardContent className="explore-card-content flex flex-col gap-4 px-5 pb-5 pt-1 sm:px-6 sm:pb-6">
                    <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {home.description}
                    </p>

                    <HostActivitiesSummary activities={home.hostActivities} />

                    <div className="flex items-center justify-between border-t pt-3 text-xs">
                        <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
                            <Users className="size-3.5" />
                            {t("homes.guests", { count: home.guestCapacity })}
                        </span>

                        <button
                            type="button"
                            data-no-drag="true"
                            onClick={handleOpenDetails}
                            className="font-semibold text-primary hover:underline cursor-pointer"
                        >
                            {t("explore.viewDetails")}
                        </button>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}

function MutualMatchDialog({ match, onClose, onViewHome }: {
    match: MutualHomeMatch;
    onClose: () => void;
    onViewHome: (id: number) => void;
}) {
    const { t } = useTranslation();
    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent className="explore-match-dialog sm:max-w-md">
                <DialogHeader className="items-center text-center sm:text-center">
                    <Heart className="explore-match-heart size-10 fill-primary text-primary" aria-hidden="true" />
                    <DialogTitle className="text-3xl">{t("explore.match.title")}</DialogTitle>
                    <DialogDescription>{t("explore.match.description")}</DialogDescription>
                </DialogHeader>
                <div className="grid grid-cols-2 gap-3">
                    {[{ label: t("explore.match.yourHome"), home: match.yourHome }, { label: t("explore.match.matchedHome"), home: match.matchedHome }].map(({ label, home }) => {
                        const image = homeImageUrl(home.primaryPhotoUrl);
                        return (
                            <div key={home.id} className="explore-match-home min-w-0 overflow-hidden rounded-xl border bg-card">
                                <div className="flex aspect-[4/3] items-center justify-center bg-muted">
                                    {image ? (
                                        <img src={image} alt="" className="size-full object-cover" />
                                    ) : (
                                        <House className="size-8 text-muted-foreground" aria-hidden="true" />
                                    )}
                                </div>
                                <div className="space-y-1 p-3">
                                    <p className="text-xs text-muted-foreground">{label}</p>
                                    <p className="break-words text-sm font-semibold">{home.title}</p>
                                    <p className="text-xs text-muted-foreground">{home.city}</p>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <Button onClick={() => onViewHome(match.matchedHome.id)}>{t("explore.match.viewMatchedHome")}</Button>
            </DialogContent>
        </Dialog>
    );
}

export default function ExploreHomesPage({
    onLogout,
    onOpenConversation,
}: {
    onLogout?: () => void;
    onOpenConversation?: (conversationId: number) => void;
}) {
    const { t } = useTranslation();
    const counties = useCounties();
    const [homes, setHomes] = useState<HomeResponse[]>([]);
    const [currentIndex, setCurrentIndex] = useState<number>(0);
    const [likedIds, setLikedIds] = useState<number[]>([]);
    const [likesLoading, setLikesLoading] = useState(true);
    const [savingDecision, setSavingDecision] = useState(false);
    const savingDecisionRef = useRef(false);
    const [swipeResetToken, setSwipeResetToken] = useState(0);
    const [passedIds, setPassedIds] = useState<number[]>([]);
    const [history, setHistory] = useState<{ homeId: number; index: number }[]>([]);
    const revisitedHomeIds = useRef(new Set<number>());
    const deckRevisionRef = useRef(0);
    const homesRequestRef = useRef(0);
    const [selectedCounty, setSelectedCounty] = useState<string>("");
    const [searchTerm, setSearchTerm] = useState<string>("");
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedHomeId, setSelectedHomeId] = useState<number | null>(null);
    const [mutualMatch, setMutualMatch] = useState<MutualHomeMatch | null>(null);

    const fetchHomes = async (countyFilter: string = "") => {
        const requestId = ++homesRequestRef.current;
        try {
            setLoading(true);
            setError(null);

            const endpoint = countyFilter
                ? `${API_URL}/api/v1/homes?county=${encodeURIComponent(countyFilter)}`
                : `${API_URL}/api/v1/homes`;

            const response = await fetch(endpoint, {
                headers: getAuthHeaders(),
            });

            if (!response.ok) {
                throw new Error(t("explore.loadFailedWithStatus", { status: response.status }));
            }

            const data: HomeResponse[] = await response.json();
            if (requestId !== homesRequestRef.current) return;
            const filtered = countyFilter
                ? data.filter((h) => h.county?.toUpperCase() === countyFilter.toUpperCase())
                : data;

            setHomes(filtered);
            setCurrentIndex(0);
        } catch (err) {
            if (requestId === homesRequestRef.current) {
                setError(errorText(err, t("explore.unknownError")));
            }
        } finally {
            if (requestId === homesRequestRef.current) setLoading(false);
        }
    };

    useEffect(() => {
        void fetchHomes();
        const controller = new AbortController();
        getLikedHomes(controller.signal)
            .then((likedHomes) => {
                if (!controller.signal.aborted) setLikedIds(likedHomes.map((home) => home.id));
            })
            .catch((err: unknown) => {
                if (!controller.signal.aborted) {
                    setError(errorText(err, t("explore.likesLoadFailed")));
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) setLikesLoading(false);
            });
        return () => controller.abort();
    }, []);

    const resetDeckForFilterChange = () => {
        deckRevisionRef.current += 1;
        revisitedHomeIds.current.clear();
        setHistory([]);
        setCurrentIndex(0);
        setSwipeResetToken((prev) => prev + 1);
    };

    const handleCountyChange = (countyId: string) => {
        resetDeckForFilterChange();
        setSelectedCounty(countyId);
        fetchHomes(countyId);
    };

    const handleClearFilters = () => {
        resetDeckForFilterChange();
        setSelectedCounty("");
        setSearchTerm("");
        fetchHomes("");
    };

    const handleBack = () => {
        const previous = history.at(-1);
        if (!previous || savingDecisionRef.current || loading || likesLoading) return;

        revisitedHomeIds.current.add(previous.homeId);
        setHistory((prev) => prev.slice(0, -1));
        setPassedIds((prev) => prev.filter((id) => id !== previous.homeId));
        setCurrentIndex(previous.index);
        setError(null);
    };

    const advanceDeck = (direction: "left" | "right", homeId: number) => {
        setHistory((prev) => [...prev, { homeId, index: currentIndex }]);
        if (direction === "left") {
            setPassedIds((prev) => [...prev, homeId]);
        } else {
            setCurrentIndex(currentIndex + 1);
        }
    };

    const handleSwipe = async (direction: "left" | "right", home: HomeResponse) => {
        if (loading || likesLoading || savingDecisionRef.current) return;

        const isLiked = likedIds.includes(home.id);
        const shouldSave = direction === "right" ? !isLiked : isLiked && revisitedHomeIds.current.has(home.id);
        if (!shouldSave) {
            advanceDeck(direction, home.id);
            return;
        }

        savingDecisionRef.current = true;
        const deckRevision = deckRevisionRef.current;
        setSavingDecision(true);
        setError(null);
        try {
            if (direction === "right") {
                const match = await likeHome(home.id);
                if (match) setMutualMatch(match);
                setLikedIds((prev) => prev.includes(home.id) ? prev : [...prev, home.id]);
            } else {
                await unlikeHome(home.id);
                setLikedIds((prev) => prev.filter((id) => id !== home.id));
            }
            if (deckRevisionRef.current === deckRevision) {
                advanceDeck(direction, home.id);
            }
        } catch (err) {
            const fallback = direction === "right" ? t("explore.likeSaveFailed") : t("homes.likes.unlikeFailed");
            setError(errorText(err, fallback));
            setSwipeResetToken((prev) => prev + 1);
        } finally {
            savingDecisionRef.current = false;
            setSavingDecision(false);
        }
    };

    const handleRestartDeck = () => {
        resetDeckForFilterChange();
        setPassedIds([]);
    };

    if (selectedHomeId !== null) {
        return (
            <HomeDetailsPage
                homeId={selectedHomeId}
                isOwner={false}
                onLogout={onLogout}
                onOpenConversation={onOpenConversation}
                onBack={() => {
                    setSelectedHomeId(null);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                }}
            />
        );
    }

    if (loading && homes.length === 0) {
        return (
            <main className="flex items-center justify-center min-h-[50vh] gap-3">
                <Loader2 className="size-6 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">{t("explore.loading")}</p>
            </main>
        );
    }

    if (error && homes.length === 0) {
        return (
            <main className="mx-auto max-w-4xl px-6 py-12">
                <div
                    role="alert"
                    className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-destructive"
                >
                    <AlertCircle className="size-5 shrink-0" />
                    <div>
                        <h2 className="font-semibold">{t("explore.errorTitle")}</h2>
                        <p className="text-sm mt-0.5">{error}</p>
                    </div>
                </div>
                <Button className="mt-4" variant="outline" onClick={() => fetchHomes(selectedCounty)}>
                    {t("explore.tryAgain")}
                </Button>
            </main>
        );
    }

    const normalizedSearch = searchTerm.trim().toLocaleLowerCase();
    const filteredHomes = normalizedSearch
        ? homes.filter((home) =>
            [home.title, home.city, home.county, getCountyName(home.county), home.description]
                .filter(Boolean)
                .some((value) => value.toLocaleLowerCase().includes(normalizedSearch))
        )
        : homes;

    const remainingHomes = filteredHomes.filter((home) => !passedIds.includes(home.id));
    const activeHome = remainingHomes[currentIndex] || null;
    const nextHome = remainingHomes[currentIndex + 1] || null;
    const decisionsDisabled = loading || likesLoading || savingDecision;
    const backButton = (
        <button
            type="button"
            onClick={handleBack}
            disabled={decisionsDisabled || history.length === 0}
            aria-label={t("explore.previousHome")}
            title={t("explore.previousHome")}
            className="relative z-10 flex size-11 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md transition-all hover:bg-muted active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:size-12"
        >
            <ArrowLeft aria-hidden="true" className="size-6" />
        </button>
    );

    return (
        <main className="explore-page mx-auto w-full max-w-6xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
            {mutualMatch && (
                <MutualMatchDialog
                    match={mutualMatch}
                    onClose={() => setMutualMatch(null)}
                    onViewHome={(homeId) => {
                        setMutualMatch(null);
                        setSelectedHomeId(homeId);
                    }}
                />
            )}
            {error && (
                <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                    {error}
                </div>
            )}
            <section className="explore-header flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-2">
                    <div className="flex items-center gap-3">
                        <div className="explore-title-icon flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <Compass className="size-6" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                                {t("nav.explore")}
                            </h1>
                            <p className="mt-1 text-sm text-muted-foreground sm:text-base">
                                {t("explore.subtitle")}
                            </p>
                        </div>
                    </div>
                </div>

                {homes.length > 0 && (
                    <div className="explore-stats flex flex-wrap items-center gap-2">
                        <div className="explore-stat explore-stat--passed flex items-center gap-2 rounded-full border border-rose-500/20 bg-rose-500/5 px-3.5 py-2 text-xs font-medium text-rose-600">
                            <X className="size-3.5" />
                            {t("explore.passed")} <span className="font-bold tabular-nums">{passedIds.length}</span>
                        </div>
                        <div className="explore-stat explore-stat--saved flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3.5 py-2 text-xs font-medium text-emerald-700">
                            <Heart className="size-3.5" />
                            {t("explore.saved")} <span className="font-bold tabular-nums">{likedIds.length}</span>
                        </div>
                    </div>
                )}
            </section>

            <Card className="explore-filter-panel overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-card via-card to-primary/[0.035] shadow-sm">
                <CardContent className="space-y-4 p-4 sm:p-5">
                    <div className="explore-filter-heading flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                            <SlidersHorizontal className="size-4 text-primary" />
                            {t("explore.findNextStay")}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {t("explore.searchHint")}
                        </p>
                    </div>

                    <div className="explore-search-grid grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(220px,280px)]">
                        <div className="explore-search-field group relative">
                            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                            <input
                                type="search"
                                value={searchTerm}
                                onChange={(event) => {
                                    resetDeckForFilterChange();
                                    setSearchTerm(event.target.value);
                                }}
                                placeholder={t("explore.searchPlaceholder")}
                                aria-label={t("explore.searchLabel")}
                                className="explore-search-input h-12 w-full rounded-2xl border border-border/80 bg-background/90 pl-12 pr-11 text-sm shadow-sm outline-none transition-all placeholder:text-muted-foreground/80 hover:border-primary/40 focus:border-primary focus:ring-4 focus:ring-primary/10"
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        resetDeckForFilterChange();
                                        setSearchTerm("");
                                    }}
                                    aria-label={t("explore.clearSearch")}
                                    className="explore-search-clear absolute right-3 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                >
                                    <X className="size-4" />
                                </button>
                            )}
                        </div>

                        <div className="explore-county-field">
                            <Select
                                value={selectedCounty || ALL_COUNTIES_VALUE}
                                onValueChange={(value) => handleCountyChange(value === ALL_COUNTIES_VALUE ? "" : value)}
                            >
                                <SelectTrigger
                                    aria-label={t("explore.countyFilterLabel")}
                                    className="explore-county-select h-12 w-full rounded-2xl border-border/80 bg-white text-sm shadow-sm transition-all hover:border-primary/40 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/10 [&>svg:first-child]:size-4 [&>svg:first-child]:text-primary"
                                >
                                    <MapPin aria-hidden="true" />
                                    <SelectValue placeholder={t("explore.allCounties")} />
                                </SelectTrigger>
                                <SelectContent
                                    position="popper"
                                    side="bottom"
                                    sideOffset={8}
                                    align="start"
                                    className="explore-county-content"
                                >
                                    <SelectItem value={ALL_COUNTIES_VALUE}>{t("explore.allCounties")}</SelectItem>
                                    {counties.map((county) => (
                                        <SelectItem key={county.id} value={county.id}>
                                            {county.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="explore-filter-meta flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span className="inline-flex size-2 rounded-full bg-emerald-500" />
                            {loading
                                ? t("explore.updatingHomes")
                                : t("explore.homesFound", { count: filteredHomes.length })}
                            {searchTerm && <span>{t("explore.forSearch", { term: searchTerm })}</span>}
                        </div>

                        {(selectedCounty || searchTerm) && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setSearchTerm("");
                                    if (selectedCounty) {
                                        handleClearFilters();
                                    } else {
                                        resetDeckForFilterChange();
                                    }
                                }}
                                className="h-8 rounded-full px-3 text-xs text-muted-foreground hover:text-primary"
                            >
                                <X className="mr-1.5 size-3.5" />
                                {t("explore.clearAllFilters")}
                            </Button>
                        )}
                    </div>
                </CardContent>
            </Card>

            {remainingHomes.length > 0 && activeHome && (
                <div className="explore-section-heading flex items-center justify-between px-1">
                    <div>
                        <h2 className="text-lg font-semibold tracking-tight">{t("explore.sectionTitle")}</h2>
                        <p className="text-xs text-muted-foreground">{t("explore.sectionHint")}</p>
                    </div>
                    <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold tabular-nums text-muted-foreground">
                        {t("explore.counter", { current: currentIndex + 1, total: remainingHomes.length })}
                    </span>
                </div>
            )}

            {homes.length === 0 ? (
                <Card className="rounded-2xl border bg-card shadow-sm">
                    <CardContent className="py-16 text-center space-y-4">
                        <div className="size-16 mx-auto rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                            <Compass className="size-8 opacity-50" />
                        </div>
                        <div className="space-y-1">
                            <h3 className="font-semibold text-lg">{t("explore.noHomesTitle")}</h3>
                            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                                {selectedCounty
                                    ? t("explore.noHomesInCounty", { county: getCountyName(selectedCounty) })
                                    : t("explore.noHomes")}
                            </p>
                        </div>
                        {selectedCounty && (
                            <Button size="sm" onClick={handleClearFilters}>
                                {t("explore.clearFilters")}
                            </Button>
                        )}
                    </CardContent>
                </Card>
            ) : filteredHomes.length === 0 ? (
                <Card className="rounded-3xl border border-dashed bg-card shadow-sm">
                    <CardContent className="flex flex-col items-center gap-4 px-6 py-14 text-center">
                        <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                            <Search className="size-7" />
                        </div>
                        <div className="space-y-1.5">
                            <h3 className="text-lg font-semibold">{t("explore.noMatchesTitle")}</h3>
                            <p className="mx-auto max-w-md text-sm text-muted-foreground">
                                {t("explore.noMatchesText")}
                            </p>
                        </div>
                        <Button
                            variant="outline"
                            className="rounded-xl"
                            onClick={() => {
                                resetDeckForFilterChange();
                                setSearchTerm("");
                                if (selectedCounty) {
                                    handleClearFilters();
                                }
                            }}
                        >
                            {t("explore.clearSearchAndFilters")}
                        </Button>
                    </CardContent>
                </Card>
            ) : !activeHome ? (
                <Card className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-3xl border bg-gradient-to-br from-primary/[0.06] to-background pl-3 shadow-sm sm:gap-4 sm:pl-5">
                    {backButton}
                    <CardContent className="py-14 px-6 text-center space-y-5">
                        <div className="size-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center text-primary">
                            <Sparkles className="size-8" />
                        </div>
                        <div className="space-y-1.5">
                            <h3 className="text-xl font-bold">{t("explore.allSeenTitle")}</h3>
                            <p className="text-sm text-muted-foreground max-w-md mx-auto">
                                <Trans
                                    i18nKey="explore.allSeenSummary"
                                    count={likedIds.length}
                                    values={{ passed: passedIds.length }}
                                    components={{
                                        liked: <span className="font-semibold text-emerald-600" />,
                                        passed: <span className="font-semibold text-rose-600" />,
                                    }}
                                />
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                            <Button onClick={handleRestartDeck} className="gap-2 rounded-xl">
                                <RotateCcw className="size-4" />
                                {t("explore.swipeAgain")}
                            </Button>
                            {selectedCounty && (
                                <Button variant="outline" onClick={handleClearFilters} className="rounded-xl">
                                    {t("explore.viewAllCounties")}
                                </Button>
                            )}
                        </div>
                    </CardContent>
                </Card>
            ) : (
                <div className="explore-home-results mx-auto grid w-full max-w-[40rem] grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-5 py-2 sm:gap-x-4">
                    {backButton}
                    <div className="explore-home-stack relative w-full max-w-xl">
                        {nextHome && (
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-0 translate-y-3 scale-[0.96] opacity-60"
                            >
                                <Card className="h-full overflow-hidden border rounded-3xl bg-card">
                                    <div className="h-72 sm:h-80 w-full bg-muted overflow-hidden">
                                        <img
                                            src={
                                                nextHome.photos?.[0]?.url
                                                    ? `${API_URL}${nextHome.photos[0].url}`
                                                    : nextHome.primaryPhotoUrl
                                                        ? `${API_URL}${nextHome.primaryPhotoUrl}`
                                                        : fallbackImageSrc(t("explore.noImageAvailable"))
                                            }
                                            alt=""
                                            className="h-full w-full object-cover"
                                        />
                                    </div>
                                </Card>
                            </div>
                        )}

                        <TinderSwipeCard
                            key={`${activeHome.id}-${swipeResetToken}`}
                            home={activeHome}
                            onSelect={(id) => setSelectedHomeId(id)}
                            onSwipe={(direction, home) => { void handleSwipe(direction, home); }}
                            disabled={decisionsDisabled}
                        />
                    </div>

                    <div className="explore-action-buttons col-start-2 flex items-center justify-center gap-6 pt-1">
                        <button
                            type="button"
                            onClick={() => { void handleSwipe("left", activeHome); }}
                            disabled={decisionsDisabled}
                            aria-label={t("explore.passLabel")}
                            title={t("explore.passTitle")}
                            className="explore-pass-button flex size-14 items-center justify-center rounded-full border border-rose-500/30 bg-background text-rose-500 shadow-md transition-all hover:scale-105 hover:bg-rose-500 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:size-16"
                        >
                            <X className="size-7" />
                        </button>

                        <button
                            type="button"
                            onClick={() => { void handleSwipe("right", activeHome); }}
                            disabled={decisionsDisabled}
                            aria-label={t("explore.likeLabel")}
                            title={t("explore.likeTitle")}
                            className="explore-like-button flex size-14 items-center justify-center rounded-full border border-emerald-500/30 bg-background text-emerald-600 shadow-md transition-all hover:scale-105 hover:bg-emerald-600 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:size-16"
                        >
                            <Heart className="size-7" />
                        </button>
                    </div>
                </div>
            )}
        </main>
    );
}
