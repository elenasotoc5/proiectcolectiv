import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
    CheckCircle2,
    AlertCircle,
    Loader2,
    Plus,
    Trash2,
    Edit3,
    Briefcase,
    User,
    MapPin,
    House,
    Sparkles,
    Check,
    X,
    CalendarCheck,
    ImagePlus,
    Compass,
    ShieldCheck,
} from "lucide-react";
import type { DashboardView } from "@/components/layout/DashboardSidebar";
import RomaniaCountyMap from "@/features/counties/RomaniaCountyMap";
import { ACTIVITY_CATEGORIES, CURATED_PREFERENCES, useProfileLabels } from "@/features/profile/profileLabels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs";

import { getAuthHeaders, clearStoredAuth, getStoredUserId } from "@/lib/auth";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import {
    useCounties,
    getCountyName,
    isValidCountyId,
    ROMANIAN_COUNTIES,
} from "@/features/counties/counties";
import { apiErrorText, localizeApiError, errorText } from "@/i18n/apiErrors";
import "./ProfilePage.css";
import "./EditProfileModal.css";

const API_URL = import.meta.env.API_URL || import.meta.env.VITE_API_URL || "http://localhost:8080";

export interface ActivityItem {
    id?: number;
    title: string;
    description: string;
    category: string;
}

export interface UserProfile {
    userId: number;
    firstName: string;
    lastName: string;
    gender: "Male" | "Female" | null;
    email: string;
    bio: string;
    occupation: string;
    location: string;
    avatarUrl: string;
    preferences: string[];
    preferredCounties: string[];
    activities: ActivityItem[];
    hasHome?: boolean;
}

interface ProfilePageProps {
    onLogout?: () => void;
    onNavigate?: (view: DashboardView) => void;
}

const EMPTY_PROFILE: UserProfile = {
    userId: 0,
    firstName: "",
    lastName: "",
    gender: null,
    email: "",
    bio: "",
    occupation: "",
    location: "",
    avatarUrl: "",
    preferences: [],
    preferredCounties: [],
    activities: [],
};

const getInitialProfile = (): UserProfile => {
    try {
        const storedUser = localStorage.getItem("lifeSwapUser");
        const storedUserId = getStoredUserId();
        if (storedUser) {
            const parsed = JSON.parse(storedUser);
            return {
                ...EMPTY_PROFILE,
                userId: parsed.id || storedUserId || 0,
                firstName: parsed.firstName || "",
                lastName: parsed.lastName || "",
                email: parsed.email || "",
            };
        }
        if (storedUserId) {
            return {
                ...EMPTY_PROFILE,
                userId: storedUserId,
            };
        }
    } catch {
    }
    return EMPTY_PROFILE;
};

const getProfileSnapshot = (profile: UserProfile) =>
    JSON.stringify({
        firstName: profile.firstName,
        lastName: profile.lastName,
        gender: profile.gender,
        bio: profile.bio,
        occupation: profile.occupation,
        location: profile.location,
        preferences: profile.preferences,
        preferredCounties: profile.preferredCounties,
        activities: profile.activities,
    });

const getEditableDetails = (profile: UserProfile) => ({
    firstName: profile.firstName,
    lastName: profile.lastName,
    gender: profile.gender,
    bio: profile.bio,
    occupation: profile.occupation,
    location: profile.location,
});

export default function ProfilePage({ onLogout, onNavigate }: ProfilePageProps) {
    const { t } = useTranslation();
    const { preferenceLabel, activityCategoryLabel, genderLabel } = useProfileLabels();
    const availableCounties = useCounties();
    const [profile, setProfile] = useState<UserProfile>(getInitialProfile);
    const [savedSnapshot, setSavedSnapshot] = useState(
        () => getProfileSnapshot(getInitialProfile())
    );
    const hasUnsavedChanges = getProfileSnapshot(profile) !== savedSnapshot;
    const allCountiesSelected = ROMANIAN_COUNTIES.every(({ id }) => profile.preferredCounties.includes(id));
    const [isLoading, setIsLoading] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isUpdatingInfo, setIsUpdatingInfo] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [hasHome, setHasHome] = useState(false);
    const [userHomeTitle, setUserHomeTitle] = useState("");
    const [activeTab, setActiveTab] = useState("overview");

    const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
    const [editForm, setEditForm] = useState(() => getEditableDetails(EMPTY_PROFILE));
    const [photoDraft, setPhotoDraft] = useState<{ file: File; preview: string } | null>();
    const [editError, setEditErrorState] = useState("");
    const [editErrorRevision, setEditErrorRevision] = useState(0);
    const setEditError = (message: string) => {
        setEditErrorState(message);
        if (message) setEditErrorRevision((revision) => revision + 1);
    };
    const photoInput = useRef<HTMLInputElement>(null);
    const editErrorRef = useRef<HTMLParagraphElement>(null);
    const pendingPreview = photoDraft?.preview;
    const photoPreview = photoDraft === null ? "" : pendingPreview ?? profile.avatarUrl;
    const hasEditedDetails = JSON.stringify(editForm) !== JSON.stringify(getEditableDetails(profile));

    useEffect(() => {
        return () => {
            if (pendingPreview) URL.revokeObjectURL(pendingPreview);
        };
    }, [pendingPreview]);

    useEffect(() => {
        if (!editError || !isEditProfileOpen) return;
        editErrorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        editErrorRef.current?.focus({ preventScroll: true });
    }, [editError, editErrorRevision, isEditProfileOpen]);

    const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
    const [activityForm, setActivityForm] = useState<{
        index: number | null;
        title: string;
        description: string;
        category: string;
    }>({
        index: null,
        title: "",
        description: "",
        category: ACTIVITY_CATEGORIES[0],
    });

    const [customTagInput, setCustomTagInput] = useState("");

    useEffect(() => {
        const userIdNum = profile.userId || getStoredUserId();
        if (!userIdNum || userIdNum <= 0) {
            return;
        }

        const fetchProfile = async () => {
            setIsLoading(true);
            try {
                const [profileRes, homeRes] = await Promise.all([
                    fetch(`${API_URL}/api/v1/users/${userIdNum}/profile`, {
                        headers: {
                            ...getAuthHeaders(),
                        },
                    }),
                    fetch(`${API_URL}/api/v1/homes/mine`, {
                        headers: {
                            ...getAuthHeaders(),
                        },
                    }).catch(() => null),
                ]);

                if (profileRes.status === 401) {
                    clearStoredAuth();
                    onLogout?.();
                    return;
                }
                if (profileRes.ok) {
                    const data = await profileRes.json();

                    const updatedProfile: UserProfile = {
                        ...profile,
                        userId: data.userId || userIdNum,
                        firstName: data.firstName ?? profile.firstName,
                        lastName: data.lastName ?? profile.lastName,
                        gender: data.gender ?? null,
                        email: data.email ?? profile.email,
                        bio: data.bio ?? "",
                        occupation: data.occupation ?? "",
                        location: data.location ?? "",
                        avatarUrl: data.avatarUrl ?? "",
                        preferences: Array.isArray(data.preferences) ? data.preferences : [],
                        preferredCounties: Array.isArray(data.preferredCounties) ? data.preferredCounties : [],
                        activities: Array.isArray(data.activities) ? data.activities : [],
                        hasHome: Boolean(data.hasHome),
                    };
                    setProfile(updatedProfile);
                    setSavedSnapshot(getProfileSnapshot(updatedProfile));
                    if (data.hasHome) {
                        setHasHome(true);
                    }
                }

                if (homeRes && homeRes.ok) {
                    const homes = await homeRes.json();
                    if (Array.isArray(homes) && homes.length > 0) {
                        setHasHome(true);
                        setUserHomeTitle(homes[0].title || t("profile.defaultHomeTitle"));
                    } else if (homeRes.status === 200) {
                        setHasHome(false);
                        setUserHomeTitle("");
                    }
                }
            } catch (err) {
                console.warn("Could not fetch profile from backend:", err);
            } finally {
                setIsLoading(false);
            }
        };

        fetchProfile();
    }, [onLogout]);

    const handleTogglePreference = (tag: string) => {
        setProfile((prev) => {
            const exists = prev.preferences.includes(tag);
            const newPrefs = exists
                ? prev.preferences.filter((p) => p !== tag)
                : [...prev.preferences, tag];
            return { ...prev, preferences: newPrefs };
        });
        setStatusMessage(null);
    };

    const handleAddCustomTag = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = customTagInput.trim();
        if (!trimmed) return;
        if (!profile.preferences.includes(trimmed)) {
            setProfile((prev) => ({
                ...prev,
                preferences: [...prev.preferences, trimmed],
            }));
        }
        setCustomTagInput("");
    };

    const handleTogglePreferredCounty = (code: string) => {
        if (!code || !isValidCountyId(code)) return;
        const normalized = code.trim().toUpperCase();
        setProfile((prev) => {
            const current = prev.preferredCounties || [];
            const exists = current.includes(normalized);
            const next = exists
                ? current.filter((c) => c !== normalized)
                : [...current, normalized];
            return { ...prev, preferredCounties: next };
        });
        setStatusMessage(null);
    };

    const setPreferredCounties = (preferredCounties: string[]) => {
        setProfile((prev) => ({ ...prev, preferredCounties }));
        setStatusMessage(null);
    };

    const handleOpenEditModal = () => {
        setEditError("");
        setPhotoDraft(undefined);
        setEditForm(getEditableDetails(profile));
        setIsEditProfileOpen(true);
    };

    const closeEditModal = () => {
        setPhotoDraft(undefined);
        setIsEditProfileOpen(false);
    };

    const selectProfilePhoto = (file: File) => {
        if (!file.size || (file.type && !["image/jpeg", "image/png", "image/webp"].includes(file.type))) {
            setEditError(t("profile.errors.photoType"));
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setEditError(t("profile.errors.photoSize"));
            return;
        }
        setEditError("");
        setPhotoDraft({ file, preview: URL.createObjectURL(file) });
    };

    const saveProfilePhoto = async (userId: number, draft: File | null) => {
        const body = draft ? new FormData() : undefined;
        if (draft) body?.append("file", draft);
        const response = await fetch(`${API_URL}/api/v1/users/${userId}/profile/photo`, {
            method: draft ? "POST" : "DELETE",
            headers: getAuthHeaders(),
            body,
        });
        if (response.status === 401) {
            clearStoredAuth();
            onLogout?.();
            return null;
        }
        if (!response.ok) {
            const error = await response.json().catch(() => null);
            throw new Error(localizeApiError(apiErrorText(error), draft ? t("profile.errors.photoUpload") : t("profile.errors.photoRemove")));
        }
        return draft ? (await response.json()).avatarUrl as string : "";
    };

    const handleSaveEditModal = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isUpdatingInfo || isSaving || isLoading || (!hasEditedDetails && photoDraft === undefined)) return;

        const userId = profile.userId || getStoredUserId();
        if (!userId) {
            setEditError(t("profile.errors.loginToSave"));
            return;
        }

        const details = {
            ...editForm,
            firstName: editForm.firstName.trim(),
            lastName: editForm.lastName.trim(),
            bio: editForm.bio.trim(),
            occupation: editForm.occupation.trim(),
            location: editForm.location.trim(),
        };
        if (hasEditedDetails && (!details.firstName || !details.lastName || !details.location)) {
            setEditError(t("profile.errors.requiredDetails"));
            return;
        }

        setIsUpdatingInfo(true);
        setStatusMessage(null);
        setEditError("");

        let detailsSaved = false;
        try {
            if (hasEditedDetails) {
                const response = await fetch(`${API_URL}/api/v1/users/${userId}/profile`, {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        ...getAuthHeaders(),
                    },
                    body: JSON.stringify({
                        ...details,
                        preferences: profile.preferences,
                        preferredCounties: profile.preferredCounties,
                        activities: profile.activities,
                    }),
                });
                if (response.status === 401) {
                    clearStoredAuth();
                    onLogout?.();
                }
                if (!response.ok) {
                    const error = await response.json().catch(() => null);
                    throw new Error(localizeApiError(apiErrorText(error), t("profile.errors.updateInfo")));
                }

                const data = await response.json().catch(() => null);
                try {
                    const storedUser = localStorage.getItem("lifeSwapUser");
                    if (storedUser) {
                        localStorage.setItem("lifeSwapUser", JSON.stringify({
                            ...JSON.parse(storedUser),
                            firstName: details.firstName,
                            lastName: details.lastName,
                        }));
                    }
                } catch {}

                const updatedProfile: UserProfile = {
                    ...profile,
                    ...details,
                    userId: data?.userId || userId,
                    firstName: data?.firstName ?? details.firstName,
                    lastName: data?.lastName ?? details.lastName,
                    gender: data?.gender ?? details.gender,
                    bio: data?.bio ?? details.bio,
                    occupation: data?.occupation ?? details.occupation,
                    location: data?.location ?? details.location,
                    avatarUrl: data ? data.avatarUrl ?? "" : profile.avatarUrl,
                    preferences: Array.isArray(data?.preferences) ? data.preferences : profile.preferences,
                    preferredCounties: Array.isArray(data?.preferredCounties) ? data.preferredCounties : profile.preferredCounties,
                    activities: Array.isArray(data?.activities) ? data.activities : profile.activities,
                };
                setProfile(updatedProfile);
                setEditForm(getEditableDetails(updatedProfile));
                setSavedSnapshot(getProfileSnapshot(updatedProfile));
                detailsSaved = true;
            }

            if (photoDraft !== undefined) {
                const avatarUrl = await saveProfilePhoto(userId, photoDraft?.file ?? null);
                if (avatarUrl === null) return;
                setProfile((current) => ({ ...current, avatarUrl }));
            }

            setStatusMessage({
                type: "success",
                text: hasEditedDetails ? t("profile.infoUpdated") : t("profile.photoUpdated"),
            });
            closeEditModal();
        } catch (error) {
            const message = errorText(error, t("profile.errors.updateProfile"));
            setEditError(detailsSaved ? t("profile.errors.detailsSavedPrefix", { message }) : message);
        } finally {
            setIsUpdatingInfo(false);
        }
    };

    const handleOpenActivityModal = (index: number | null = null) => {
        if (index !== null && profile.activities[index]) {
            const act = profile.activities[index];
            setActivityForm({
                index,
                title: act.title,
                description: act.description,
                category: act.category || ACTIVITY_CATEGORIES[0],
            });
        } else {
            setActivityForm({
                index: null,
                title: "",
                description: "",
                category: ACTIVITY_CATEGORIES[0],
            });
        }
        setIsActivityModalOpen(true);
    };

    const handleSaveActivityModal = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activityForm.title.trim()) return;

        setProfile((prev) => {
            const newActivities = [...prev.activities];
            const newItem: ActivityItem = {
                title: activityForm.title.trim(),
                description: activityForm.description.trim(),
                category: activityForm.category,
            };

            if (activityForm.index !== null) {
                newActivities[activityForm.index] = newItem;
            } else {
                newActivities.push(newItem);
            }

            return { ...prev, activities: newActivities };
        });

        setIsActivityModalOpen(false);
        setStatusMessage(null);
    };

    const handleDeleteActivity = (index: number) => {
        setProfile((prev) => ({
            ...prev,
            activities: prev.activities.filter((_, i) => i !== index),
        }));
    };

    const hasEnoughPreferences = profile.preferences.length >= 3;
    const hasEnoughActivities = profile.activities.length >= 1;
    const hasLocation = Boolean(profile.location?.trim());
    const isReadyForMatching = hasHome && hasEnoughPreferences && hasEnoughActivities && hasLocation;
    const missingRequirementsText = [
        !hasHome ? t("profile.missing.home") : null,
        !hasEnoughPreferences ? t("profile.missing.preferences") : null,
        !hasEnoughActivities ? t("profile.missing.activities") : null,
        !hasLocation ? t("profile.missing.location") : null,
    ]
        .filter((item): item is string => item !== null)
        .join(t("profile.listSeparator"));

    const handleSaveAll = async () => {
        setStatusMessage(null);

        const userId = profile.userId || getStoredUserId();
        if (!userId) {
            setStatusMessage({
                type: "error",
                text: t("profile.errors.registerToSave"),
            });
            return;
        }

        if (!hasLocation) {
            setStatusMessage({
                type: "error",
                text: t("profile.errors.locationRequired"),
            });
            return;
        }

        setIsSaving(true);
        try {
            const response = await fetch(`${API_URL}/api/v1/users/${userId}/profile`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    ...getAuthHeaders(),
                },
                body: JSON.stringify({
                    firstName: profile.firstName,
                    lastName: profile.lastName,
                    gender: profile.gender,
                    bio: profile.bio,
                    occupation: profile.occupation,
                    location: profile.location,
                    preferences: profile.preferences,
                    preferredCounties: profile.preferredCounties,
                    activities: profile.activities,
                }),
            });

            if (!response.ok) {
                if (response.status === 401) {
                    clearStoredAuth();
                    setStatusMessage({
                        type: "error",
                        text: t("profile.errors.sessionExpired"),
                    });
                    return;
                }
                const errData = await response.json().catch(() => null);
                throw new Error(localizeApiError(apiErrorText(errData), t("profile.errors.saveFailed")));
            }
            setSavedSnapshot(getProfileSnapshot(profile));
            if (isReadyForMatching) {
                setStatusMessage({
                    type: "success",
                    text: t("profile.savedReady"),
                });
            } else {
                setStatusMessage({
                    type: "success",
                    text: t("profile.savedMissing", { missing: missingRequirementsText }),
                });
            }
        } catch (err: unknown) {
            const errorMsg = errorText(err, t("profile.errors.connection"));
            setStatusMessage({
                type: "error",
                text: errorMsg,
            });
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <main className="profile-page min-h-screen bg-background text-foreground pb-20">
            <header className="profile-page-header border-b border-border bg-background">
                <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-5">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight">{t("nav.profile")}</h1>
                        <p>{t("profile.subtitle")}</p>
                    </div>


                </div>
            </header>

            <div className="profile-page-shell mx-auto w-full max-w-5xl px-6 pt-8 space-y-8">

                {statusMessage && (
                    <Alert
                        variant={statusMessage.type === "error" ? "destructive" : "default"}
                        className={statusMessage.type === "success" ? "border-green-500/50 bg-green-500/10 text-green-700 dark:text-green-300" : ""}
                    >
                        {statusMessage.type === "success" ? (
                            <CheckCircle2 className="size-4 text-green-600 dark:text-green-400" />
                        ) : (
                            <AlertCircle className="size-4" />
                        )}
                        <AlertTitle>{statusMessage.type === "success" ? t("profile.success") : t("profile.notice")}</AlertTitle>
                        <AlertDescription>{statusMessage.text}</AlertDescription>
                    </Alert>
                )}

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="profile-tab-list mb-6">
                        <TabsTrigger value="overview">
                            {t("profile.tabs.overview")}
                        </TabsTrigger>

                        <TabsTrigger value="preferences">
                            {t("profile.tabs.preferences")}
                        </TabsTrigger>

                        <TabsTrigger value="activities">
                            {t("profile.tabs.activities")}
                        </TabsTrigger>
                    </TabsList>
                    <TabsContent value="overview" className="profile-tab-panel space-y-6">
                        <Card className={`profile-section-card border-2 transition-all ${isReadyForMatching ? "border-green-500/40 bg-green-500/5" : "border-amber-500/40 bg-amber-500/5"}`}>
                            <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5">
                                <div className="flex items-center gap-3">
                                    <div className={`p-3 rounded-2xl ${isReadyForMatching ? "bg-green-500/20 text-green-600" : "bg-amber-500/20 text-amber-600"}`}>
                                        <Sparkles className="size-6" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-lg flex items-center gap-2">
                                            {isReadyForMatching ? t("profile.readiness.readyTitle") : t("profile.readiness.incompleteTitle")}
                                            {isReadyForMatching && (
                                                <Badge variant="default" className="bg-green-600 text-white">{t("profile.readiness.active")}</Badge>
                                            )}
                                        </h3>
                                        <p className="text-sm text-muted-foreground">
                                            {isReadyForMatching
                                                ? t("profile.readiness.readyDescription")
                                                : t("profile.readiness.incompleteDescription")}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 text-sm font-medium self-end sm:self-center">
                                    <span className={`px-2.5 py-1 rounded-full text-xs flex items-center gap-1 ${hasHome ? "bg-green-500/20 text-green-700 dark:text-green-300" : "bg-destructive/15 text-destructive border border-destructive/30 font-medium"}`}>
                                        {hasHome ? <Check className="size-3" /> : <AlertCircle className="size-3 text-destructive" />}
                                        {hasHome ? t("profile.readiness.homeAdded") : t("profile.readiness.homeMissing")}
                                    </span>
                                    <span className={`px-2.5 py-1 rounded-full text-xs flex items-center gap-1 ${hasEnoughPreferences ? "bg-green-500/20 text-green-700 dark:text-green-300" : "bg-amber-500/20 text-amber-700 dark:text-amber-300"}`}>
                                        {hasEnoughPreferences ? <Check className="size-3" /> : <AlertCircle className="size-3" />}
                                        {t("profile.readiness.preferencesProgress", { count: profile.preferences.length })}
                                    </span>
                                    <span className={`px-2.5 py-1 rounded-full text-xs flex items-center gap-1 ${hasEnoughActivities ? "bg-green-500/20 text-green-700 dark:text-green-300" : "bg-amber-500/20 text-amber-700 dark:text-amber-300"}`}>
                                        {hasEnoughActivities ? <Check className="size-3" /> : <AlertCircle className="size-3" />}
                                        {t("profile.readiness.activitiesProgress", { count: profile.activities.length })}
                                    </span>
                                    <span className={`px-2.5 py-1 rounded-full text-xs flex items-center gap-1 ${hasLocation ? "bg-green-500/20 text-green-700 dark:text-green-300" : "bg-destructive/15 text-destructive border border-destructive/30 font-medium"}`}>
                                        {hasLocation ? <Check className="size-3" /> : <AlertCircle className="size-3 text-destructive" />}
                                        {hasLocation ? t("profile.readiness.locationSet") : t("profile.readiness.locationMissing")}
                                    </span>
                                </div>
                            </CardContent>
                        </Card>

                        {!isReadyForMatching && (
                            <div className="flex flex-col gap-3 p-4 rounded-xl border border-destructive/20 bg-destructive/10 text-sm">
                                <div className="flex items-center gap-2 font-semibold text-destructive">
                                    <AlertCircle className="size-4 shrink-0 text-destructive" />
                                    <span>
                                        {t("profile.readiness.cantMatch", { missing: missingRequirementsText })}
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {t("profile.readiness.completeBelow")}
                                </p>
                                <div className="grid gap-2.5 sm:grid-cols-3 pt-1">
                                    <div className={`p-3 rounded-lg border text-xs flex flex-col justify-between gap-2.5 ${hasHome ? "bg-background/80 border-border" : "bg-background border-destructive/30 shadow-sm"}`}>
                                        <div>
                                            <div className="flex items-center gap-2 font-medium">
                                                <House className={`size-4 ${hasHome ? "text-green-600" : "text-destructive"}`} />
                                                <span>{t("profile.readiness.stepHome")}</span>
                                            </div>
                                            <p className="text-muted-foreground text-[11px] mt-1">
                                                {hasHome ? (userHomeTitle || t("profile.readiness.homeListingAdded")) : t("profile.readiness.addHomeHint")}
                                            </p>
                                        </div>
                                        {!hasHome && onNavigate && (
                                            <Button size="sm" variant="default" className="w-full h-7 text-xs font-semibold" onClick={() => onNavigate("my-home")}>
                                                {t("profile.readiness.addHome")}
                                            </Button>
                                        )}
                                    </div>
                                    <div className={`p-3 rounded-lg border text-xs flex flex-col justify-between gap-2.5 ${hasEnoughPreferences ? "bg-background/80 border-border" : "bg-background border-amber-500/30 shadow-sm"}`}>
                                        <div>
                                            <div className="flex items-center gap-2 font-medium">
                                                <Sparkles className={`size-4 ${hasEnoughPreferences ? "text-green-600" : "text-amber-600"}`} />
                                                <span>{t("profile.readiness.stepPreferences", { count: profile.preferences.length })}</span>
                                            </div>
                                            <p className="text-muted-foreground text-[11px] mt-1">
                                                {hasEnoughPreferences ? t("profile.readiness.preferencesSelected") : t("profile.readiness.preferencesHint")}
                                            </p>
                                        </div>
                                        {!hasEnoughPreferences && (
                                            <Button size="sm" variant="outline" className="w-full h-7 text-xs font-semibold" onClick={() => setActiveTab("preferences")}>
                                                {t("profile.readiness.setPreferences")}
                                            </Button>
                                        )}
                                    </div>
                                    <div className={`p-3 rounded-lg border text-xs flex flex-col justify-between gap-2.5 ${hasEnoughActivities ? "bg-background/80 border-border" : "bg-background border-amber-500/30 shadow-sm"}`}>
                                        <div>
                                            <div className="flex items-center gap-2 font-medium">
                                                <CalendarCheck className={`size-4 ${hasEnoughActivities ? "text-green-600" : "text-amber-600"}`} />
                                                <span>{t("profile.readiness.stepActivities", { count: profile.activities.length })}</span>
                                            </div>
                                            <p className="text-muted-foreground text-[11px] mt-1">
                                                {hasEnoughActivities ? t("profile.readiness.activityReady") : t("profile.readiness.activitiesHint")}
                                            </p>
                                        </div>
                                        {!hasEnoughActivities && (
                                            <Button size="sm" variant="outline" className="w-full h-7 text-xs font-semibold" onClick={() => setActiveTab("activities")}>
                                                {t("profile.readiness.addActivity")}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        <Card className="profile-section-card overflow-hidden">
                            <div className="h-28 bg-gradient-to-r from-primary/30 via-primary/10 to-accent" />
                            <CardContent className="relative px-6 pb-6 pt-0">
                                <div className="flex flex-col sm:flex-row sm:items-end justify-between -mt-12 sm:-mt-14 mb-4 gap-4">
                                    <div className="flex items-end gap-4">
                                        <div className="size-24 sm:size-28 rounded-2xl bg-primary text-primary-foreground font-bold text-3xl flex items-center justify-center border-4 border-background shadow-md overflow-hidden">
                                            {profile.avatarUrl ? (
                                                <img src={profile.avatarUrl} alt={t("profile.card.avatarAlt")} className="size-full object-cover" />
                                            ) : profile.firstName || profile.lastName ? (
                                                `${profile.firstName?.[0] || ""}${profile.lastName?.[0] || ""}`
                                            ) : (
                                                <User className="size-10 text-primary-foreground" />
                                            )}
                                        </div>
                                        <div className="mb-1">
                                            <h2 className="text-2xl font-bold tracking-tight">
                                                {profile.firstName || profile.lastName
                                                    ? `${profile.firstName} ${profile.lastName}`.trim()
                                                    : t("profile.card.yourProfile")}
                                            </h2>
                                            <p className="text-sm text-muted-foreground flex items-center gap-1.5 mt-0.5">
                                                <Briefcase className="size-4 text-primary" />
                                                <span>{profile.occupation || t("profile.card.occupationNotSet")}</span>
                                            </p>
                                            {profile.gender && (
                                                <p className="text-sm text-muted-foreground mt-1">
                                                    {t("profile.card.genderLine", { gender: genderLabel(profile.gender) })}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={handleOpenEditModal}
                                        className="gap-2"
                                        disabled={isUpdatingInfo}
                                    >
                                        <Edit3 className="size-4" /> {t("profile.card.editInfo")}
                                    </Button>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 mb-3 text-xs">
                                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${!profile.location?.trim() ? "bg-destructive/10 text-destructive border border-destructive/30 font-medium" : "bg-muted text-muted-foreground"}`}>
                                        <MapPin className={`size-3.5 ${!profile.location?.trim() ? "text-destructive" : "text-primary"}`} />
                                        <span>{profile.location || t("profile.card.cityNotSet")}</span>
                                        {!profile.location?.trim() && (
                                            <span className="text-destructive font-semibold text-[11px]">{t("profile.card.required")}</span>
                                        )}
                                    </div>
                                </div>

                                {!hasLocation && (
                                    <div className="flex items-center gap-2 text-xs text-destructive font-medium bg-destructive/10 border border-destructive/20 px-3.5 py-2 rounded-xl mb-4">
                                        <AlertCircle className="size-4 shrink-0 text-destructive" />
                                        <span>
                                <strong>{t("profile.card.requiredMissing")}</strong> {t("profile.card.requiredMissingDetail")}
                            </span>
                                    </div>
                                )}

                                <p className="text-sm leading-relaxed text-muted-foreground bg-muted/30 p-4 rounded-xl border border-border/50">
                                    {profile.bio || t("profile.card.noBio")}
                                </p>
                            </CardContent>
                        </Card>

                    </TabsContent>

                    <TabsContent value="preferences" className="profile-tab-panel space-y-6">
                        <Card className="profile-section-card">
                            <CardHeader className="pb-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                        <CardTitle className="text-xl flex items-center gap-2">
                                            <Sparkles className="size-5 text-primary" />
                                            {t("profile.preferences.title")}
                                        </CardTitle>
                                        <CardDescription className="mt-1">
                                            {t("profile.preferences.descriptionBefore")}{" "}
                                            <strong className="text-foreground">{t("profile.preferences.descriptionStrong")}</strong>{" "}
                                            {t("profile.preferences.descriptionAfter")}
                                        </CardDescription>
                                    </div>
                                    <Badge
                                        variant={hasEnoughPreferences ? "default" : "destructive"}
                                        className="w-fit"
                                    >
                                        {t("profile.preferences.selectedBadge", { count: profile.preferences.length })} {hasEnoughPreferences && "✓"}
                                    </Badge>
                                </div>
                            </CardHeader>

                            <CardContent className="space-y-6 pt-2">
                                <div className="p-4 rounded-xl bg-muted/40 border border-border/60">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
                                        {t("profile.preferences.activeTags", { count: profile.preferences.length })}
                                    </p>
                                    {profile.preferences.length === 0 ? (
                                        <p className="text-sm text-muted-foreground italic">
                                            {t("profile.preferences.noneSelected")}
                                        </p>
                                    ) : (
                                        <div className="flex flex-wrap gap-2">
                                            {profile.preferences.map((tag) => (
                                                <Badge
                                                    key={tag}
                                                    variant="secondary"
                                                    className="px-3 py-1.5 text-sm font-medium gap-1.5 bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 cursor-pointer"
                                                    onClick={() => handleTogglePreference(tag)}
                                                >
                                                    {preferenceLabel(tag)}
                                                    <X className="size-3.5 hover:text-destructive" />
                                                </Badge>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-4">
                                    {CURATED_PREFERENCES.map((cat) => (
                                        <div key={cat.key} className="space-y-2">
                                            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                                {cat.emoji} {t(`profile.preferences.categories.${cat.key}`)}
                                            </h4>
                                            <div className="flex flex-wrap gap-2">
                                                {cat.tags.map((tag) => {
                                                    const isSelected = profile.preferences.includes(tag);
                                                    return (
                                                        <button
                                                            key={tag}
                                                            type="button"
                                                            onClick={() => handleTogglePreference(tag)}
                                                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 border ${
                                                                isSelected
                                                                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                                                                    : "bg-background hover:bg-muted text-foreground border-border"
                                                            }`}
                                                        >
                                                            {isSelected && <Check className="size-3.5" />}
                                                            {preferenceLabel(tag)}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <form onSubmit={handleAddCustomTag} className="flex items-center gap-2 pt-2 border-t border-border">
                                    <Input
                                        placeholder={t("profile.preferences.customPlaceholder")}
                                        value={customTagInput}
                                        onChange={(e) => setCustomTagInput(e.target.value)}
                                        className="max-w-md"
                                    />
                                    <Button type="submit" variant="secondary" size="sm" className="gap-1.5">
                                        <Plus className="size-4" /> {t("profile.preferences.addTag")}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>

                        <Card className="profile-section-card">
                            <CardHeader className="pb-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <CardTitle className="text-xl flex items-center gap-2">
                                            <MapPin className="size-5 text-primary" />
                                            {t("profile.destinations.title")}
                                        </CardTitle>
                                        <CardDescription className="mt-1">
                                            {t("profile.destinations.description")}
                                        </CardDescription>
                                    </div>
                                    <Badge
                                        variant="outline"
                                        className={
                                            profile.preferredCounties.length > 0
                                                ? "border-primary text-primary"
                                                : "border-muted-foreground/40 text-muted-foreground"
                                        }
                                    >
                                        {t("profile.destinations.selectedBadge", { count: profile.preferredCounties.length })}
                                    </Badge>
                                </div>
                            </CardHeader>

                            <CardContent className="space-y-5 pt-2">
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="min-h-11 px-4"
                                        disabled={isLoading || allCountiesSelected}
                                        onClick={() => setPreferredCounties(ROMANIAN_COUNTIES.map(({ id }) => id))}
                                    >
                                        {t("profile.destinations.selectAll")}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        className="min-h-11 px-4"
                                        disabled={isLoading || profile.preferredCounties.length === 0}
                                        onClick={() => setPreferredCounties([])}
                                    >
                                        {t("profile.destinations.clearAll")}
                                    </Button>
                                </div>
                                <RomaniaCountyMap
                                    selectedCounties={profile.preferredCounties}
                                    onToggle={handleTogglePreferredCounty}
                                />
                                <div className="p-4 rounded-xl bg-muted/40 border border-border/60">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
                                        {t("profile.destinations.targetCounties", { count: profile.preferredCounties.length })}
                                    </p>
                                    {profile.preferredCounties.length === 0 ? (
                                        <p className="text-sm text-muted-foreground italic">
                                            {t("profile.destinations.noneSelected")}
                                        </p>
                                    ) : (
                                        <div className="flex flex-wrap gap-2">
                                            {profile.preferredCounties.map((code) => (
                                                <Badge
                                                    key={code}
                                                    variant="secondary"
                                                    className="px-3 py-1.5 text-sm font-medium gap-1.5 bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 cursor-pointer"
                                                    onClick={() => handleTogglePreferredCounty(code)}
                                                >
                                                    📍 {getCountyName(code)} ({code})
                                                    <X className="size-3.5 hover:text-destructive" />
                                                </Badge>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <Label>{t("profile.destinations.multiSelectLabel")}</Label>
                                    <details className="group max-w-md rounded-lg border border-border bg-background">
                                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                                            <span>
                                                {profile.preferredCounties.length === 0
                                                    ? t("profile.destinations.selectPlaceholder")
                                                    : t("profile.destinations.countiesSelected", { count: profile.preferredCounties.length })}
                                            </span>
                                            <span aria-hidden="true" className="text-muted-foreground transition-transform group-open:rotate-180">⌄</span>
                                        </summary>
                                        <div className="max-h-64 overflow-y-auto border-t border-border p-2" role="group" aria-label={t("profile.destinations.countiesGroupLabel")}>
                                            {availableCounties.map((county) => (
                                                <label
                                                    key={county.id}
                                                    className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        className="size-4 accent-primary"
                                                        checked={profile.preferredCounties.includes(county.id)}
                                                        onChange={() => handleTogglePreferredCounty(county.id)}
                                                    />
                                                    <span>{county.name} ({county.id})</span>
                                                </label>
                                            ))}
                                        </div>
                                    </details>
                                    <p className="text-xs text-muted-foreground">
                                        {t("profile.destinations.hint")}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                    </TabsContent>

                    <TabsContent value="activities" className="profile-tab-panel space-y-6">
                        <Card className="profile-section-card">
                            <CardHeader className="pb-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <CardTitle className="text-xl flex items-center gap-2">
                                            <CalendarCheck className="size-5 text-primary" />
                                            {t("profile.activities.title")}
                                        </CardTitle>
                                        <CardDescription className="mt-1">
                                            {t("profile.activities.description")}
                                        </CardDescription>
                                    </div>
                                    <Button
                                        size="sm"
                                        onClick={() => handleOpenActivityModal(null)}
                                        className="gap-2 shrink-0 font-medium"
                                    >
                                        <Plus className="size-4" /> {t("profile.activities.add")}
                                    </Button>
                                </div>
                            </CardHeader>

                            <CardContent className="pt-2">
                                {profile.activities.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center p-8 text-center border-2 border-dashed border-border rounded-xl bg-muted/20">
                                        <CalendarCheck className="size-10 text-muted-foreground/60 mb-3" />
                                        <h4 className="font-semibold text-base mb-1">{t("profile.activities.emptyTitle")}</h4>
                                        <p className="text-sm text-muted-foreground max-w-sm mb-4">
                                            {t("profile.activities.emptyDescription")}
                                        </p>
                                        <Button size="sm" onClick={() => handleOpenActivityModal(null)} className="gap-2">
                                            <Plus className="size-4" /> {t("profile.activities.addFirst")}
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        {profile.activities.map((act, index) => (
                                            <Card key={index} className="flex flex-col justify-between border border-border/80 hover:border-primary/40 transition-colors">
                                                <CardContent className="p-4 space-y-2">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <Badge variant="outline" className="text-xs bg-muted/60">
                                                            {act.category ? activityCategoryLabel(act.category) : t("profile.activities.general")}
                                                        </Badge>
                                                        <div className="flex items-center gap-1">
                                                            <Button
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                onClick={() => handleOpenActivityModal(index)}
                                                                className="text-muted-foreground hover:text-foreground"
                                                                title={t("profile.activities.edit")}
                                                            >
                                                                <Edit3 className="size-3.5" />
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                onClick={() => handleDeleteActivity(index)}
                                                                className="text-muted-foreground hover:text-destructive"
                                                                title={t("profile.activities.delete")}
                                                            >
                                                                <Trash2 className="size-3.5" />
                                                            </Button>
                                                        </div>
                                                    </div>

                                                    <h4 className="font-semibold text-base leading-snug">
                                                        {act.title}
                                                    </h4>
                                                    {act.description && (
                                                        <p className="text-sm text-muted-foreground leading-relaxed">
                                                            {act.description}
                                                        </p>
                                                    )}
                                                </CardContent>
                                            </Card>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                    </TabsContent>
                </Tabs>

                <div className="sticky bottom-4 z-10 flex items-center justify-between p-4 rounded-2xl bg-card/95 border border-border shadow-xl backdrop-blur-md">
                    <div className="flex items-center gap-2">
                        {isReadyForMatching ? (
                            <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400 font-medium">
                                <CheckCircle2 className="size-5" />
                                <span>{t("profile.footer.ready")}</span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2 text-sm text-destructive font-medium">
                                <AlertCircle className="size-5 shrink-0" />
                                <span>
                                {t("profile.footer.needs", {
                                    needs: [
                                        !hasHome ? t("profile.footer.needHome") : null,
                                        profile.preferences.length < 3 ? t("profile.footer.needPreferences", { count: 3 - profile.preferences.length }) : null,
                                        profile.activities.length < 1 ? t("profile.footer.needActivity") : null,
                                        !hasLocation ? t("profile.footer.needLocation") : null,
                                    ].filter(Boolean).join(t("profile.listSeparator")),
                                })}
                            </span>
                            </div>
                        )}
                    </div>

                    <Button
                        size="default"
                        onClick={handleSaveAll}
                        disabled={isSaving || isUpdatingInfo || !hasUnsavedChanges}
                        className="gap-2 font-semibold px-6 shadow-md"
                    >
                        {isSaving ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                        {t("profile.footer.saveChanges")}
                    </Button>
                </div>
            </div>

            <Dialog open={isEditProfileOpen} onOpenChange={(open) => {
                if (!open && !isUpdatingInfo) closeEditModal();
            }}>
                <DialogContent className="edit-profile-dialog-content" showCloseButton={false}>
                    <aside className="edit-profile-sidebar">
                        <div className="edit-profile-brand">
                            <span className="edit-profile-brand-mark"><House className="size-5" aria-hidden="true" /></span>
                            <span>{t("common.appName")}</span>
                        </div>
                        <div className="edit-profile-sidebar-avatar" aria-label={t("profile.editDialog.photoPreviewAlt")}>
                            {photoPreview ? <img src={photoPreview} alt={t("profile.editDialog.photoPreviewAlt")} /> : <User aria-hidden="true" />}
                        </div>
                        <h2 className="edit-profile-sidebar-title">{t("profile.editDialog.sidebarTitle")}</h2>
                        <p className="edit-profile-sidebar-copy">{t("profile.editDialog.sidebarCopy")}</p>
                        <div className="edit-profile-benefits">
                            <div className="edit-profile-benefit"><span className="edit-profile-benefit-icon"><CheckCircle2 aria-hidden="true" /></span><div><strong>{t("profile.editDialog.benefits.trustTitle")}</strong><p>{t("profile.editDialog.benefits.trustText")}</p></div></div>
                            <div className="edit-profile-benefit"><span className="edit-profile-benefit-icon"><Compass aria-hidden="true" /></span><div><strong>{t("profile.editDialog.benefits.swapsTitle")}</strong><p>{t("profile.editDialog.benefits.swapsText")}</p></div></div>
                            <div className="edit-profile-benefit"><span className="edit-profile-benefit-icon"><ShieldCheck aria-hidden="true" /></span><div><strong>{t("profile.editDialog.benefits.safeTitle")}</strong><p>{t("profile.editDialog.benefits.safeText")}</p></div></div>
                        </div>
                        <div className="edit-profile-sidebar-art" aria-hidden="true" />
                    </aside>

                    <section className="edit-profile-form-panel">
                        <DialogHeader className="edit-profile-form-header">
                            <span className="edit-profile-heading-icon"><ImagePlus aria-hidden="true" /></span>
                            <div>
                                <DialogTitle className="edit-profile-form-title">{t("profile.editDialog.title")}</DialogTitle>
                                <DialogDescription className="edit-profile-form-description">{t("profile.editDialog.description")}</DialogDescription>
                            </div>
                            <Button type="button" variant="ghost" size="icon" className="edit-profile-close" aria-label={t("profile.editDialog.closeLabel")} onClick={closeEditModal} disabled={isUpdatingInfo}><X className="size-4" /></Button>
                        </DialogHeader>

                        <form onSubmit={handleSaveEditModal} noValidate className="edit-profile-form">
                            <div className="edit-profile-form-fields">
                                <div className="edit-profile-field-grid">
                                    <div className="edit-profile-field"><Label className="edit-profile-field-label" htmlFor="firstName"><User aria-hidden="true" />{t("profile.editDialog.firstName")}</Label><Input className="edit-profile-control" id="firstName" value={editForm.firstName} onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })} required /></div>
                                    <div className="edit-profile-field"><Label className="edit-profile-field-label" htmlFor="lastName"><User aria-hidden="true" />{t("profile.editDialog.lastName")}</Label><Input className="edit-profile-control" id="lastName" value={editForm.lastName} onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })} required /></div>
                                </div>
                                <div className="edit-profile-gender-field">
                                    <Label className="edit-profile-field-label"><User aria-hidden="true" />{t("profile.editDialog.gender")}</Label>
                                    <RadioGroup value={editForm.gender ?? ""} onValueChange={(value) => setEditForm({ ...editForm, gender: value as "Male" | "Female" })} className="edit-profile-gender-options">
                                        <Label htmlFor="gender-male" className="edit-profile-gender-card"><RadioGroupItem value="Male" id="gender-male" /><span>{t("profile.gender.male")}</span></Label>
                                        <Label htmlFor="gender-female" className="edit-profile-gender-card"><RadioGroupItem value="Female" id="gender-female" /><span>{t("profile.gender.female")}</span></Label>
                                    </RadioGroup>
                                </div>
                                <div className="edit-profile-field-grid">
                                    <div className="edit-profile-field"><Label className="edit-profile-field-label" htmlFor="occupation"><Briefcase aria-hidden="true" />{t("profile.editDialog.occupation")}</Label><Input className="edit-profile-control" id="occupation" placeholder={t("profile.editDialog.occupationPlaceholder")} value={editForm.occupation} onChange={(e) => setEditForm({ ...editForm, occupation: e.target.value })} /></div>
                                    <div className="edit-profile-field"><Label className="edit-profile-field-label" htmlFor="location"><MapPin aria-hidden="true" />{t("profile.editDialog.location")} <span className="text-destructive">*</span></Label><Input className="edit-profile-control" id="location" placeholder={t("profile.editDialog.locationPlaceholder")} value={editForm.location} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} required /></div>
                                </div>
                                <div className="edit-profile-field"><Label className="edit-profile-field-label" htmlFor="bio"><Sparkles aria-hidden="true" />{t("profile.editDialog.bio")}</Label><Textarea className="edit-profile-control" id="bio" rows={3} placeholder={t("profile.editDialog.bioPlaceholder")} value={editForm.bio} onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })} /></div>
                                <div className="edit-profile-field">
                                    <Label className="edit-profile-field-label" htmlFor="profilePhoto"><ImagePlus aria-hidden="true" />{t("profile.editDialog.photo")}</Label>
                                    <div className="edit-profile-photo-box">
                                        <div className="edit-profile-photo-preview" aria-label={t("profile.editDialog.selectedPhotoPreview")}>{photoPreview ? <img src={photoPreview} alt={t("profile.editDialog.photoPreviewAlt")} /> : <User aria-hidden="true" />}</div>
                                        <div className="edit-profile-photo-content">
                                            <span className="edit-profile-photo-title">{photoDraft?.file.name || (photoDraft === null ? t("profile.editDialog.willBeRemoved") : t("profile.editDialog.choosePhotoPrompt"))}</span>
                                            <span className="edit-profile-photo-help">{t("profile.editDialog.photoHint")}</span>
                                            {photoDraft?.file && <span className="edit-profile-photo-selected" role="status">{t("profile.editDialog.photoSelected")}</span>}
                                            <div className="edit-profile-photo-actions">
                                                <Input ref={photoInput} type="file" aria-label={t("profile.editDialog.choosePhotoLabel")} accept="image/jpeg,image/png,image/webp" className="edit-profile-file-input" disabled={isLoading || isUpdatingInfo || isSaving || !profile.userId} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) selectProfilePhoto(file); }} />
                                                <Button type="button" className="edit-profile-upload-button" onClick={() => photoInput.current?.click()} disabled={isLoading || isUpdatingInfo || isSaving || !profile.userId}><ImagePlus className="size-4" aria-hidden="true" />{photoDraft?.file ? t("profile.editDialog.changePhoto") : t("profile.editDialog.uploadPhoto")}</Button>
                                                {(photoDraft !== undefined || profile.avatarUrl) && <Button type="button" variant="outline" className="edit-profile-remove-photo-button" onClick={() => { setEditError(""); setPhotoDraft(photoDraft !== undefined ? undefined : null); }} disabled={isUpdatingInfo}>{photoDraft === null ? t("profile.editDialog.undoRemoval") : photoDraft ? t("profile.editDialog.cancelPhotoChange") : t("profile.editDialog.removePhotoButton")}</Button>}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                {editError && <p ref={editErrorRef} role="alert" tabIndex={-1} className="edit-profile-save-error">{editError}</p>}
                            </div>
                            <DialogFooter className="edit-profile-footer">
                                <Button type="button" variant="outline" className="edit-profile-cancel" onClick={closeEditModal} disabled={isUpdatingInfo}>{t("common.cancel")}</Button>
                                <Button type="submit" className="edit-profile-submit" disabled={isLoading || isSaving || isUpdatingInfo || (!hasEditedDetails && photoDraft === undefined)}>{isUpdatingInfo ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}{isUpdatingInfo ? t("profile.editDialog.updating") : t("profile.editDialog.submit")}</Button>
                            </DialogFooter>
                        </form>
                    </section>
                </DialogContent>
            </Dialog>

            <Dialog open={isActivityModalOpen} onOpenChange={setIsActivityModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {activityForm.index !== null ? t("profile.activityDialog.editTitle") : t("profile.activityDialog.addTitle")}
                        </DialogTitle>
                        <DialogDescription>
                            {t("profile.activityDialog.description")}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSaveActivityModal} className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="actTitle">{t("profile.activityDialog.titleLabel")}</Label>
                            <Input
                                id="actTitle"
                                placeholder={t("profile.activityDialog.titlePlaceholder")}
                                value={activityForm.title}
                                onChange={(e) => setActivityForm({ ...activityForm, title: e.target.value })}
                                required
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="actCategory">{t("profile.activityDialog.category")}</Label>
                            <NativeSelect
                                id="actCategory"
                                value={activityForm.category}
                                onChange={(e) => setActivityForm({ ...activityForm, category: e.target.value })}
                            >
                                {ACTIVITY_CATEGORIES.map((cat) => (
                                    <NativeSelectOption key={cat} value={cat}>
                                        {activityCategoryLabel(cat)}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="actDesc">{t("profile.activityDialog.details")}</Label>
                            <Textarea
                                id="actDesc"
                                rows={3}
                                placeholder={t("profile.activityDialog.detailsPlaceholder")}
                                value={activityForm.description}
                                onChange={(e) => setActivityForm({ ...activityForm, description: e.target.value })}
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" onClick={() => setIsActivityModalOpen(false)}>
                                {t("common.cancel")}
                            </Button>
                            <Button type="submit">
                                {activityForm.index !== null ? t("profile.activityDialog.update") : t("profile.activityDialog.add")}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </main>
    );

}
