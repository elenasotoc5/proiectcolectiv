import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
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
import { Link } from "react-router-dom";
import "./DashboardPage.css";

const API_URL =
    import.meta.env.API_URL || import.meta.env.VITE_API_URL || "http://localhost:8080";

interface DashboardPageProps {
    onNavigate: (view: DashboardView) => void;
    onLogout?: () => void;
}

export default function DashboardPage({ onNavigate, onLogout }: DashboardPageProps) {
    const { t } = useTranslation();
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
                        setUserName(name);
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

    const missingText = [
        !hasHome ? t("dashboard.missingItems.home") : null,
        !hasEnoughPreferences ? t("dashboard.missingItems.preferences") : null,
        !hasEnoughActivities ? t("dashboard.missingItems.activities") : null,
    ]
        .filter(Boolean)
        .join(t("dashboard.listSeparator"));

    return (
        <main className="dashboard-page px-6 py-12 md:p-8 max-w-5xl mx-auto space-y-8">
            <div className="dashboard-page-header">
                <h1 className="text-3xl font-bold tracking-tight">
                    {userName ? t("dashboard.welcomeNamed", { name: userName }) : t("dashboard.welcome")}
                </h1>
                <p className="text-muted-foreground text-sm mt-1">
                    {t("dashboard.subtitle")}
                </p>
            </div>

            {loading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground py-6">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    <span>{t("dashboard.loading")}</span>
                </div>
            ) : (
                /* Matching Readiness Widget */
                <Card className={`dashboard-readiness-card border-2 transition-all ${
                    isReadyForMatching ? "border-green-500/40 bg-green-500/5" : "border-amber-500/40 bg-amber-500/5"
                }`}>
                    <CardHeader className="pb-3">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <HeartHandshake className={`size-6 ${isReadyForMatching ? "text-green-600" : "text-amber-600"}`} />
                                <CardTitle className="text-lg font-semibold">
                                    {isReadyForMatching ? t("dashboard.readyTitle") : t("dashboard.statusTitle")}
                                </CardTitle>
                            </div>
                            <Badge variant={isReadyForMatching ? "default" : "secondary"} className={isReadyForMatching ? "bg-green-600 text-white self-start sm:self-auto" : "bg-amber-500/20 text-amber-800 dark:text-amber-300 self-start sm:self-auto"}>
                                {isReadyForMatching ? t("dashboard.readyBadge") : t("dashboard.incompleteBadge")}
                            </Badge>
                        </div>
                        <CardDescription>
                            {isReadyForMatching
                                ? t("dashboard.readyDescription")
                                : t("dashboard.missingDescription", { missing: missingText })}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {!isReadyForMatching && (
                            <Alert variant="destructive" className="border-destructive/30 bg-destructive/10 text-destructive dark:text-red-300 py-3">
                                <AlertCircle className="size-4" />
                                <AlertTitle className="text-sm font-semibold">{t("dashboard.lockedTitle")}</AlertTitle>
                                <AlertDescription className="text-xs mt-0.5">
                                    {t("dashboard.lockedDescription", { missing: missingText })}
                                </AlertDescription>
                            </Alert>
                        )}

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div className={`dashboard-requirement-card p-3.5 rounded-xl border flex flex-col justify-between gap-2 ${
                                hasHome ? "bg-background/80 border-green-500/30" : "bg-background border-destructive/30"
                            }`}>
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold flex items-center gap-1.5">
                                        <House className={`size-4 ${hasHome ? "text-green-600" : "text-destructive"}`} />
                                        {t("dashboard.homeListing")}
                                    </span>
                                    {hasHome ? (
                                        <CheckCircle2 className="size-4 text-green-600" />
                                    ) : (
                                        <span className="text-[11px] font-bold text-destructive">{t("dashboard.missing")}</span>
                                    )}
                                </div>
                                <p className="text-[12px] text-muted-foreground">
                                    {hasHome ? t("dashboard.homeReady") : t("dashboard.addHomeListing")}
                                </p>
                                {!hasHome && (
                                    <Button size="sm" variant="default" className="w-full h-7 text-xs font-semibold" onClick={() => onNavigate("my-home")}>
                                        {t("dashboard.addHome")}
                                    </Button>
                                )}
                            </div>

                            <div className={`dashboard-requirement-card p-3.5 rounded-xl border flex flex-col justify-between gap-2 ${
                                hasEnoughPreferences ? "bg-background/80 border-green-500/30" : "bg-background border-amber-500/30"
                            }`}>
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold flex items-center gap-1.5">
                                        <Sparkles className={`size-4 ${hasEnoughPreferences ? "text-green-600" : "text-amber-600"}`} />
                                        {t("dashboard.preferences")}
                                    </span>
                                    {hasEnoughPreferences ? (
                                        <CheckCircle2 className="size-4 text-green-600" />
                                    ) : (
                                        <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">{preferencesCount}/3</span>
                                    )}
                                </div>
                                <p className="text-[12px] text-muted-foreground">
                                    {hasEnoughPreferences ? t("dashboard.preferencesSelected", { count: preferencesCount }) : t("dashboard.needPreferences")}
                                </p>
                                {!hasEnoughPreferences && (
                                    <Button size="sm" variant="outline" className="w-full h-7 text-xs font-semibold" onClick={() => onNavigate("profile")}>
                                        {t("dashboard.setPreferences")}
                                    </Button>
                                )}
                            </div>

                            <div className={`dashboard-requirement-card p-3.5 rounded-xl border flex flex-col justify-between gap-2 ${
                                hasEnoughActivities ? "bg-background/80 border-green-500/30" : "bg-background border-amber-500/30"
                            }`}>
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold flex items-center gap-1.5">
                                        <CalendarCheck className={`size-4 ${hasEnoughActivities ? "text-green-600" : "text-amber-600"}`} />
                                        {t("dashboard.hostActivities")}
                                    </span>
                                    {hasEnoughActivities ? (
                                        <CheckCircle2 className="size-4 text-green-600" />
                                    ) : (
                                        <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">0/1</span>
                                    )}
                                </div>
                                <p className="text-[12px] text-muted-foreground">
                                    {hasEnoughActivities ? t("dashboard.activitiesAdded", { count: activitiesCount }) : t("dashboard.needActivity")}
                                </p>
                                {!hasEnoughActivities && (
                                    <Button size="sm" variant="outline" className="w-full h-7 text-xs font-semibold" onClick={() => onNavigate("profile")}>
                                        {t("dashboard.addActivity")}
                                    </Button>
                                )}
                            </div>
                        </div>

                        <div className="pt-2 flex justify-end">
                            <Button
                                size="sm"
                                variant={isReadyForMatching ? "default" : "outline"}
                                onClick={() => onNavigate("matches")}
                                className="gap-1.5 font-semibold text-xs"
                            >
                                {isReadyForMatching ? t("dashboard.goToMatches") : t("dashboard.checkChecklist")}
                                <ArrowRight className="size-3.5" />
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Quick Navigation Cards */}
            <div className="dashboard-quick-access grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="dashboard-quick-card hover:border-primary/50 transition-colors cursor-pointer" onClick={() => onNavigate("my-home")}>
                    <CardHeader className="pb-2">
                        <House className="size-6 text-primary mb-1" />
                        <CardTitle className="text-base font-semibold">{t("nav.myHome")}</CardTitle>
                        <CardDescription className="text-xs">
                            {t("dashboard.cards.myHome")}
                        </CardDescription>
                    </CardHeader>
                </Card>

                <Card className="dashboard-quick-card hover:border-primary/50 transition-colors cursor-pointer" onClick={() => onNavigate("matches")}>
                    <CardHeader className="pb-2">
                        <HeartHandshake className="size-6 text-primary mb-1" />
                        <CardTitle className="text-base font-semibold">{t("nav.matches")}</CardTitle>
                        <CardDescription className="text-xs">
                            {t("dashboard.cards.matches")}
                        </CardDescription>
                    </CardHeader>
                </Card>

                <Card className="dashboard-quick-card hover:border-primary/50 transition-colors cursor-pointer" onClick={() => onNavigate("profile")}>
                    <CardHeader className="pb-2">
                        <UserRound className="size-6 text-primary mb-1" />
                        <CardTitle className="text-base font-semibold">{t("nav.profile")}</CardTitle>
                        <CardDescription className="text-xs">
                            {t("dashboard.cards.profile")}
                        </CardDescription>
                    </CardHeader>
                </Card>

                <Card className="dashboard-quick-card hover:border-primary/50 transition-colors cursor-pointer" onClick={() => onNavigate("explore")}>
                    <CardHeader className="pb-2">
                        <Compass className="size-6 text-primary mb-1" />
                        <CardTitle className="text-base font-semibold">{t("nav.explore")}</CardTitle>
                        <CardDescription className="text-xs">
                            {t("dashboard.cards.explore")}
                        </CardDescription>
                    </CardHeader>
                </Card>
            </div>

            <footer className="border-t border-border pt-5 text-sm text-muted-foreground">
                <Link to="/terms" className="hover:text-foreground hover:underline">
                    {t("terms.link")}
                </Link>
            </footer>
        </main>
    );
}
