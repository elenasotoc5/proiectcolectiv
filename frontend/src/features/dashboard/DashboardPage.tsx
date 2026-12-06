import { useState, useEffect } from "react";
import {
    HeartHandshake,
    AlertCircle,
    CheckCircle2,
    House,
    Sparkles,
    CalendarCheck,
    Compass,
    UserRound,
    ArrowRight,
    Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { DashboardView } from "@/components/layout/DashboardSidebar";
import { getAuthHeaders, getStoredUserId, clearStoredAuth } from "@/lib/auth";

const API_URL =
    import.meta.env.API_URL || import.meta.env.VITE_API_URL || "http://localhost:8080";

interface DashboardPageProps {
    onNavigate: (view: DashboardView) => void;
    onLogout?: () => void;
}

export default function DashboardPage({ onNavigate, onLogout }: DashboardPageProps) {
    const [userName, setUserName] = useState<string>("");
    const [hasHome, setHasHome] = useState(false);
    const [preferencesCount, setPreferencesCount] = useState(0);
    const [activitiesCount, setActivitiesCount] = useState(0);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        const userId = getStoredUserId();

        const loadDashboard = async () => {
            try {
                const headers = getAuthHeaders();
                const [profileRes, homesRes] = await Promise.all([
                    userId ? fetch(`${API_URL}/api/v1/users/${userId}/profile`, { headers }) : Promise.resolve(null),
                    fetch(`${API_URL}/api/v1/homes/mine`, { headers }),
                ]);

                if (profileRes?.status === 401 || homesRes.status === 401) {
                    clearStoredAuth();
                    onLogout?.();
                    return;
                }

                if (profileRes && profileRes.ok) {
                    const data = await profileRes.json();
                    if (isMounted) {
                        const name = [data.firstName, data.lastName].filter(Boolean).join(" ");
                        setUserName(name || "Traveler");
                        setPreferencesCount(Array.isArray(data.preferences) ? data.preferences.length : 0);
                        setActivitiesCount(Array.isArray(data.activities) ? data.activities.length : 0);
                        if (data.hasHome) {
                            setHasHome(true);
                        }
                    }
                }

                if (homesRes.ok) {
                    const homesData = await homesRes.json();
                    if (isMounted && Array.isArray(homesData) && homesData.length > 0) {
                        setHasHome(true);
                    }
                }
            } catch (err) {
                console.warn("Could not load dashboard data:", err);
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        loadDashboard();

        return () => {
            isMounted = false;
        };
    }, [onLogout]);

    const hasEnoughPreferences = preferencesCount >= 3;
    const hasEnoughActivities = activitiesCount >= 1;
    const isReadyForMatching = hasHome && hasEnoughPreferences && hasEnoughActivities;

    const missingList = [
        !hasHome ? "home" : null,
        !hasEnoughPreferences ? "preferences" : null,
        !hasEnoughActivities ? "host activities" : null,
    ].filter(Boolean) as string[];


    return (
        <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
            {/* Dashboard Header */}
            <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="space-y-2">
                    <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary">
                        LifeSwap Dashboard
                    </Badge>
                    <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                        Welcome back{userName ? `, ${userName}` : ""}!
                    </h1>
                    <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
                        Your next home exchange starts here. Manage your listing and discover new opportunities.
                    </p>
                </div>

                {!loading && (
                    <Badge
                        variant="outline"
                        className={`w-fit px-3 py-1.5 text-sm ${
                            isReadyForMatching
                                ? "border-green-500/30 bg-green-500/10 text-green-700"
                                : "border-amber-500/30 bg-amber-500/10 text-amber-700"
                        }`}
                    >
                    <span className={`mr-2 size-2 rounded-full ${
                        isReadyForMatching ? "bg-green-500" : "bg-amber-500"
                    }`} />
                        {isReadyForMatching ? "Ready to swap" : "Profile incomplete"}
                    </Badge>
                )}
            </section>

            {loading ? (
                <div className="flex min-h-48 items-center justify-center gap-3 rounded-2xl border bg-card text-sm text-muted-foreground">
                    <Loader2 className="size-5 animate-spin text-primary" />
                    Loading your dashboard...
                </div>
            ) : (
                <>
                    {/* Matching Status */}
                    <Card className={`overflow-hidden rounded-2xl border shadow-sm ${
                        isReadyForMatching
                            ? "border-green-500/30 bg-gradient-to-br from-green-500/[0.07] to-background"
                            : "border-amber-500/30 bg-gradient-to-br from-amber-500/[0.07] to-background"
                    }`}>
                        <CardHeader className="gap-3 pb-5">
                            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                                <div className="flex items-start gap-3">
                                    <div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${
                                        isReadyForMatching
                                            ? "bg-green-500/10 text-green-600"
                                            : "bg-amber-500/10 text-amber-600"
                                    }`}>
                                        <HeartHandshake className="size-6" />
                                    </div>

                                    <div className="space-y-1">
                                        <CardTitle className="text-xl">
                                            {isReadyForMatching
                                                ? "Your home is ready to match!"
                                                : "Complete your matching profile"}
                                        </CardTitle>
                                        <CardDescription className="max-w-2xl text-sm leading-relaxed">
                                            {isReadyForMatching
                                                ? "Your home, preferences, and host activities are ready. You can now discover potential exchange partners."
                                                : "Complete the requirements below to become visible in the LifeSwap matching pool."}
                                        </CardDescription>
                                    </div>
                                </div>

                                <Badge className={`w-fit shrink-0 ${
                                    isReadyForMatching
                                        ? "bg-green-600 text-white hover:bg-green-600"
                                        : "bg-amber-500 text-white hover:bg-amber-500"
                                }`}>
                                    {isReadyForMatching ? "Ready to Swap" : "Action Required"}
                                </Badge>
                            </div>
                        </CardHeader>

                        <CardContent className="space-y-5">
                            {/* Progress */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between text-xs font-medium">
                                    <span className="text-muted-foreground">Matching requirements</span>
                                    <span>
                                    {[hasHome, hasEnoughPreferences, hasEnoughActivities].filter(Boolean).length}/3 completed
                                </span>
                                </div>

                                <div className="flex h-2 overflow-hidden rounded-full bg-muted">
                                    <div
                                        className={`rounded-full transition-all duration-500 ${
                                            isReadyForMatching ? "bg-green-600" : "bg-primary"
                                        }`}
                                        style={{
                                            width: `${
                                                ([hasHome, hasEnoughPreferences, hasEnoughActivities].filter(Boolean).length / 3) * 100
                                            }%`
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Requirements */}
                            <div className="grid gap-3 md:grid-cols-3">
                                <div className="flex items-center gap-3 rounded-xl border bg-background/80 p-4">
                                    <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                                        hasHome ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"
                                    }`}>
                                        <House className="size-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold">Home Listing</p>
                                        <p className="text-xs text-muted-foreground">
                                            {hasHome ? "Home added and ready" : "Add your home"}
                                        </p>
                                    </div>
                                    {hasHome ? (
                                        <CheckCircle2 className="size-5 shrink-0 text-green-600" />
                                    ) : (
                                        <Button size="sm" variant="outline" onClick={() => onNavigate("my-home")}>
                                            Add
                                        </Button>
                                    )}
                                </div>

                                <div className="flex items-center gap-3 rounded-xl border bg-background/80 p-4">
                                    <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                                        hasEnoughPreferences ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"
                                    }`}>
                                        <Sparkles className="size-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold">Preferences</p>
                                        <p className="text-xs text-muted-foreground">
                                            {preferencesCount}/3 minimum selected
                                        </p>
                                    </div>
                                    {hasEnoughPreferences ? (
                                        <CheckCircle2 className="size-5 shrink-0 text-green-600" />
                                    ) : (
                                        <Button size="sm" variant="outline" onClick={() => onNavigate("profile")}>
                                            Set up
                                        </Button>
                                    )}
                                </div>

                                <div className="flex items-center gap-3 rounded-xl border bg-background/80 p-4">
                                    <div className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                                        hasEnoughActivities ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"
                                    }`}>
                                        <CalendarCheck className="size-5" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold">Host Activities</p>
                                        <p className="text-xs text-muted-foreground">
                                            {activitiesCount} {activitiesCount === 1 ? "activity" : "activities"} added
                                        </p>
                                    </div>
                                    {hasEnoughActivities ? (
                                        <CheckCircle2 className="size-5 shrink-0 text-green-600" />
                                    ) : (
                                        <Button size="sm" variant="outline" onClick={() => onNavigate("profile")}>
                                            Add
                                        </Button>
                                    )}
                                </div>
                            </div>

                            {!isReadyForMatching && (
                                <Alert className="border-amber-500/30 bg-amber-500/5">
                                    <AlertCircle className="size-4 text-amber-600" />
                                    <AlertTitle className="text-sm">Matching is not active yet</AlertTitle>
                                    <AlertDescription className="text-xs text-muted-foreground">
                                        Complete your {missingList.join(", ")} to activate matching.
                                    </AlertDescription>
                                </Alert>
                            )}

                            <div className="flex justify-end border-t pt-4">
                                <Button
                                    onClick={() => onNavigate("matches")}
                                    className="gap-2"
                                >
                                    {isReadyForMatching ? "Explore My Matches" : "View Matching Status"}
                                    <ArrowRight className="size-4" />
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Quick Navigation */}
                    <section className="space-y-4">
                        <div>
                            <h2 className="text-xl font-bold tracking-tight">Quick Access</h2>
                            <p className="text-sm text-muted-foreground">
                                Everything you need to manage your exchange experience.
                            </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            {[
                                {
                                    title: "My Home",
                                    description: "Manage your home details, amenities, and photo gallery.",
                                    icon: House,
                                    view: "my-home" as DashboardView,
                                },
                                {
                                    title: "My Matches",
                                    description: "Discover potential home exchange partners.",
                                    icon: HeartHandshake,
                                    view: "matches" as DashboardView,
                                },
                                {
                                    title: "My Profile",
                                    description: "Update your bio, preferences, and host activities.",
                                    icon: UserRound,
                                    view: "profile" as DashboardView,
                                },
                                {
                                    title: "Explore Homes",
                                    description: "Browse available home listings in other cities.",
                                    icon: Compass,
                                    view: "explore" as DashboardView,
                                },
                            ].map((item) => {
                                const Icon = item.icon;

                                return (
                                    <button
                                        key={item.title}
                                        type="button"
                                        onClick={() => onNavigate(item.view)}
                                        className="group rounded-2xl text-left outline-none transition-all hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                    >
                                        <Card className="h-full rounded-2xl border bg-card shadow-sm transition-all group-hover:border-primary/40 group-hover:shadow-md">
                                            <CardHeader className="gap-3">
                                                <div className="flex items-center justify-between">
                                                    <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                                                        <Icon className="size-5" />
                                                    </div>
                                                    <ArrowRight className="size-4 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-primary" />
                                                </div>

                                                <div className="space-y-1">
                                                    <CardTitle className="text-base">{item.title}</CardTitle>
                                                    <CardDescription className="text-sm leading-relaxed">
                                                        {item.description}
                                                    </CardDescription>
                                                </div>
                                            </CardHeader>
                                        </Card>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                </>
            )}
        </main>
    );

}
