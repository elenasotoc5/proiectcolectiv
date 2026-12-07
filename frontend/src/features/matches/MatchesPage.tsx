import { useEffect, useState } from "react";
import {
    AlertCircle,
    ArrowUpRight,
    CalendarDays,
    HeartHandshake,
    Loader2,
    MapPin,
    RefreshCw,
    UserRound,
    Users,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { DashboardView } from "@/components/layout/DashboardSidebar";
import { useCounties, getCountyName } from "@/features/counties/counties";
import { clearStoredAuth } from "@/lib/auth";
import { homeImageUrl, type LikedHome } from "@/features/home/homeLikesApi";
import { getMatches, getMutualMatches, MatchesApiError, type HomeMatch } from "./matchesApi";
import "./MatchesPage.css";

interface MatchesPageProps {
    onNavigate: (view: DashboardView) => void;
    onViewHome: (homeId: number) => void;
    onLogout?: () => void;
}

function formatDate(value: string): string {
    const date = parseISO(value);
    return Number.isNaN(date.getTime()) ? value : format(date, "MMM d, yyyy");
}

function MatchCard({
    match,
    onViewHome,
}: {
    match: HomeMatch;
    onViewHome: (homeId: number) => void;
}) {
    const countyName = getCountyName(match.county);

    return (
        <Card className="matches-match-card overflow-hidden">
            <CardContent className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div className="min-w-0 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">{match.housingType}</Badge>
                        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <UserRound className="size-4" />
                            {match.ownerName || "Homeowner"}
                        </span>
                    </div>

                    <div>
                        <h2 className="text-xl font-semibold tracking-tight">{match.title}</h2>
                        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                                <MapPin className="size-4 shrink-0" />
                                {match.city}{countyName ? `, ${countyName}` : ""}
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Users className="size-4 shrink-0" />
                                Up to {match.guestCapacity} {match.guestCapacity === 1 ? "guest" : "guests"}
                            </span>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <p className="flex items-center gap-1.5 text-sm font-medium">
                            <CalendarDays className="size-4 text-primary" />
                            Compatible dates
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {match.possibleSwapPeriods.map((period) => (
                                <Badge
                                    key={`${period.startDate}-${period.endDate}`}
                                    variant="outline"
                                    className="font-normal"
                                >
                                    {formatDate(period.startDate)} – {formatDate(period.endDate)}
                                </Badge>
                            ))}
                        </div>
                    </div>
                </div>

                <Button
                    variant="outline"
                    className="shrink-0 gap-2 self-start sm:self-center"
                    onClick={() => onViewHome(match.homeId)}
                >
                    View home
                    <ArrowUpRight className="size-4" />
                </Button>
            </CardContent>
        </Card>
    );
}

export default function MatchesPage({ onNavigate, onViewHome, onLogout }: MatchesPageProps) {
    useCounties();
    const [matches, setMatches] = useState<HomeMatch[]>([]);
    const [mutualMatches, setMutualMatches] = useState<LikedHome[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [mutualError, setMutualError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        setLoading(true);
        setError(null);
        setMutualError(null);
        setMatches([]);
        setMutualMatches([]);

        const loadMatches = async () => {
            const [compatible, mutual] = await Promise.allSettled([
                getMatches(controller.signal),
                getMutualMatches(controller.signal),
            ]);
            if (controller.signal.aborted) return;
            setLoading(false);

            if ([compatible, mutual].some((result) =>
                result.status === "rejected" && result.reason instanceof MatchesApiError && result.reason.status === 401
            )) {
                clearStoredAuth();
                onLogout?.();
                return;
            }

            if (compatible.status === "fulfilled") setMatches(compatible.value);
            else setError(compatible.reason instanceof Error ? compatible.reason.message : "Could not load compatible homes.");

            if (mutual.status === "fulfilled") setMutualMatches(mutual.value);
            else setMutualError(mutual.reason instanceof Error ? mutual.reason.message : "Could not load mutual matches.");
        };

        void loadMatches();
        return () => controller.abort();
    }, [onLogout, reloadKey]);

    return (
        <main className="matches-page mx-auto w-full max-w-6xl space-y-8 px-6 py-12 md:p-8">
            <div className="matches-header flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight">
                        <HeartHandshake className="size-8 text-primary" />
                        My Matches
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Mutual likes and homes with compatible exchange dates.
                    </p>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setReloadKey((key) => key + 1)}
                    disabled={loading}
                    className="gap-2 self-start sm:self-auto"
                >
                    {loading
                        ? <Loader2 className="size-3.5 animate-spin" />
                        : <RefreshCw className="size-3.5" />}
                    Refresh matches
                </Button>
            </div>

            {!loading && (
                <section aria-labelledby="mutual-matches-heading" className="space-y-3">
                    <h2 id="mutual-matches-heading" className="text-xl font-semibold">Mutual likes</h2>
                    {mutualError ? (
                        <Alert variant="destructive" role="alert">
                            <AlertCircle className="size-4" />
                            <AlertTitle>Could not load mutual likes</AlertTitle>
                            <AlertDescription>{mutualError}</AlertDescription>
                        </Alert>
                    ) : mutualMatches.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No mutual likes yet.</p>
                    ) : (
                        mutualMatches.map((home) => {
                            const image = homeImageUrl(home.primaryPhotoUrl);
                            return (
                                <Card key={home.id} className="matches-match-card">
                                    <CardContent className="flex flex-wrap items-center gap-4 p-5">
                                        {image && <img src={image} alt="" className="size-16 rounded-lg object-cover" />}
                                        <div className="min-w-0 flex-1">
                                            <h3 className="break-words font-semibold">{home.title}</h3>
                                            <p className="text-sm text-muted-foreground">{home.city}</p>
                                        </div>
                                        <Button variant="outline" onClick={() => onViewHome(home.id)}>
                                            View home <ArrowUpRight className="size-4" />
                                        </Button>
                                    </CardContent>
                                </Card>
                            );
                        })
                    )}
                </section>
            )}

            {error && (
                <Alert variant="destructive" role="alert">
                    <AlertCircle className="size-4" />
                    <AlertTitle>Could not load matches</AlertTitle>
                    <AlertDescription className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <span>{error}</span>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setReloadKey((key) => key + 1)}
                        >
                            Try again
                        </Button>
                    </AlertDescription>
                </Alert>
            )}

            {loading ? (
                <div className="matches-loading flex min-h-56 flex-col items-center justify-center gap-3 text-muted-foreground">
                    <Loader2 className="size-8 animate-spin text-primary" />
                    <p className="text-sm">Finding homes that match your exchange preferences...</p>
                </div>
            ) : !error && matches.length === 0 ? (
                <Card className="matches-empty-card">
                    <CardContent className="flex flex-col items-center px-6 py-12 text-center">
                        <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
                            <HeartHandshake className="size-8" />
                        </div>
                        <h2 className="text-xl font-semibold">Looking for Compatible Swap Partners</h2>
                        <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                            No homes currently match your exchange preferences and available dates. As new members join
                            and home availability changes, compatible swap partners will appear here.
                        </p>
                        <div className="mt-5 flex flex-wrap justify-center gap-2">
                            <Button variant="outline" onClick={() => onNavigate("explore")}>
                                Browse All Homes
                            </Button>
                            <Button variant="outline" onClick={() => onNavigate("profile")}>
                                Update Preferences
                            </Button>
                            <Button variant="ghost" onClick={() => onNavigate("my-home")}>
                                Manage availability
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            ) : !error ? (
                <section aria-label="Compatible homes" className="matches-results space-y-4">
                    <p className="text-sm text-muted-foreground">
                        {matches.length} compatible {matches.length === 1 ? "home" : "homes"}
                    </p>
                    {matches.map((match) => (
                        <MatchCard key={match.homeId} match={match} onViewHome={onViewHome} />
                    ))}
                </section>
            ) : null}
        </main>
    );
}
