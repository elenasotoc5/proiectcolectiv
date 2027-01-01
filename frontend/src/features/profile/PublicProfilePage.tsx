import { useEffect, useState } from "react";
import { AlertCircle, ArrowLeft, BriefcaseBusiness, Loader2, MapPin, UserRound } from "lucide-react";
import i18n from "i18next";
import { useTranslation } from "react-i18next";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";
import { useProfileLabels } from "@/features/profile/profileLabels";
import UserReviewsSection from "@/features/profile/UserReviewsSection";
import { clearStoredAuth, getAuthHeaders } from "@/lib/auth";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

interface PublicProfile {
    userId: number;
    firstName: string;
    lastName: string;
    gender: "Male" | "Female" | null;
    occupation: string;
    location: string;
    bio: string;
    avatarUrl: string;
}

interface PublicProfilePageProps {
    userId: number;
    onBack: () => void;
    onLogout?: () => void;
}

function parseProfile(data: unknown): PublicProfile {
    if (!data || typeof data !== "object") {
        throw new Error("profile.publicProfile.errors.invalidProfile");
    }

    const profile = data as Record<string, unknown>;
    if (typeof profile.userId !== "number") {
        throw new Error("profile.publicProfile.errors.invalidProfile");
    }

    const optionalString = (value: unknown) => typeof value === "string" ? value : "";
    const gender = profile.gender === "Male" || profile.gender === "Female" ? profile.gender : null;
    return {
        userId: profile.userId,
        firstName: optionalString(profile.firstName),
        lastName: optionalString(profile.lastName),
        gender,
        occupation: optionalString(profile.occupation),
        location: optionalString(profile.location),
        bio: optionalString(profile.bio),
        avatarUrl: optionalString(profile.avatarUrl),
    };
}

export default function PublicProfilePage({ userId, onBack, onLogout }: PublicProfilePageProps) {
    const { t } = useTranslation();
    const { genderLabel } = useProfileLabels();
    const [profile, setProfile] = useState<PublicProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useLocalizedMessage();

    useEffect(() => {
        const controller = new AbortController();

        const loadProfile = async () => {
            try {
                const response = await fetch(`${API_URL}/api/v1/users/${userId}/public-profile`, {
                    headers: getAuthHeaders(),
                    signal: controller.signal,
                });

                if (response.status === 401) {
                    clearStoredAuth();
                    onLogout?.();
                    throw new Error("profile.publicProfile.errors.sessionExpired");
                }
                if (!response.ok) {
                    throw new Error(`http:${response.status}`);
                }

                const data: unknown = await response.json();
                if (!controller.signal.aborted) {
                    setProfile(parseProfile(data));
                }
            } catch (err) {
                if (!controller.signal.aborted && err instanceof Error) {
                    if (err.message.startsWith("http:")) {
                        const status = Number(err.message.slice(5));
                        setError(() => i18n.t("profile.publicProfile.errors.profileLoad", { status }));
                    } else if (err.message === "profile.publicProfile.errors.invalidProfile") {
                        setError(() => i18n.t("profile.publicProfile.errors.invalidProfile"));
                    } else if (err.message === "profile.publicProfile.errors.sessionExpired") {
                        setError(() => i18n.t("profile.publicProfile.errors.sessionExpired"));
                    } else {
                        setError(() => i18n.t("profile.publicProfile.errors.network"));
                    }
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        void loadProfile();
        return () => controller.abort();
    }, [userId, onLogout, setError]);

    const displayName = profile
        ? [profile.firstName, profile.lastName].filter(Boolean).join(" ") || t("profile.publicProfile.member")
        : "";
    const initials = profile
        ? `${profile.firstName.slice(0, 1)}${profile.lastName.slice(0, 1)}`.toUpperCase()
        : "";

    return (
        <main className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
            <Button variant="outline" onClick={onBack} className="rounded-full">
                <ArrowLeft className="mr-2 size-4" />
                {t("profile.publicProfile.back")}
            </Button>

            {loading ? (
                <div role="status" className="flex min-h-48 items-center justify-center gap-3 text-sm text-muted-foreground">
                    <Loader2 className="size-6 animate-spin text-primary" />
                    {t("profile.publicProfile.loading")}
                </div>
            ) : error ? (
                <div role="alert" className="flex items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-5 text-destructive">
                    <AlertCircle className="size-5 shrink-0" />
                    {error}
                </div>
            ) : profile ? (
                <>
                    <Card className="overflow-hidden">
                        <div className="h-28 bg-gradient-to-r from-primary/30 via-primary/10 to-accent" />
                        <CardContent className="relative space-y-4 px-6 pb-6 pt-0">
                            <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end">
                                <Avatar size="lg" className="size-24 border-4 border-background shadow-md">
                                    <AvatarImage src={profile.avatarUrl || undefined} alt={displayName} />
                                    <AvatarFallback className="bg-primary text-2xl font-bold text-primary-foreground">
                                        {initials || <UserRound className="size-9" />}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="pb-1">
                                    <h1 className="text-2xl font-bold tracking-tight">{displayName}</h1>
                                    {profile.occupation && (
                                        <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                                            <BriefcaseBusiness className="size-4 text-primary" />
                                            {profile.occupation}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {(profile.gender || profile.location) && (
                                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
                                    {profile.gender && (
                                        <p className="flex items-center gap-1.5">
                                            <UserRound className="size-4 text-primary" />
                                            {t("profile.card.genderLine", { gender: genderLabel(profile.gender) })}
                                        </p>
                                    )}
                                    {profile.location && (
                                        <p className="flex items-center gap-1.5">
                                            <MapPin className="size-4 text-primary" />
                                            {profile.location}
                                        </p>
                                    )}
                                </div>
                            )}
                            <p className="whitespace-pre-line rounded-xl border border-border/50 bg-muted/30 p-4 text-sm leading-relaxed text-muted-foreground">
                                {profile.bio || t("profile.publicProfile.noBio")}
                            </p>
                        </CardContent>
                    </Card>

                    <UserReviewsSection userId={profile.userId} />
                </>
            ) : null}
        </main>
    );
}