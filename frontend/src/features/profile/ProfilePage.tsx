import { useState, useEffect } from "react";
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
    Mail,
    Compass,
    ArrowUpRight,
    Image as ImageIcon,
    ShieldCheck,
    MapPinned,
    UserRound,
    CalendarDays,
} from "lucide-react";
import type { DashboardView } from "@/components/layout/DashboardSidebar";
import RomaniaCountyMap from "@/features/counties/RomaniaCountyMap";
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
} from "@/features/counties/counties";
import { getHomeAvailability, type AvailabilityPeriod } from "@/features/swap-requests/swapRequestsApi";
import "./ProfilePage.css";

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

interface ProfileHome {
    id: number;
    title: string;
    city: string;
    county: string;
    housingType: string;
    guestCapacity: number;
    description: string;
    amenities?: string[];
    primaryPhotoUrl?: string;
}

interface ProfilePageProps {
    onLogout?: () => void;
    onNavigate?: (view: DashboardView) => void;
}

const CURATED_PREFERENCES = [
    { category: "Daily Routine", tags: ["Early Bird", "Night Owl", "Remote Worker", "Office Commuter", "Active & On-the-Go", "Peace & Quiet"] },
    { category: "Hobbies & Passions", tags: ["Tech & Coding", "Gaming", "Photography", "Arts & Museums", "Reading & Literature", "Music & Concerts", "Film & Cinema"] },
    { category: "Lifestyle & Movement", tags: ["Sports & Gym", "Running", "Hiking & Outdoors", "Cooking & Foodie", "Coffee Culture", "Cycling", "Yoga & Wellness"] },
    { category: "Social & Community", tags: ["Social & Extrovert", "Cozy & Introvert", "Food & Dining Out", "Live Events", "Language Exchange", "Pet Lover"] },
];

const ACTIVITY_CATEGORIES = [
    "Food, Coffee & Dining",
    "Sports & Fitness",
    "Work & Productivity",
    "Culture & Arts",
    "Outdoors & Nature",
    "Nightlife & Social",
    "Local Gems & Neighborhood",
];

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
            const parsed: unknown = JSON.parse(storedUser);
            const user = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
            const id = typeof user.id === "number" ? user.id : storedUserId;
            return {
                ...EMPTY_PROFILE,
                userId: id || 0,
                firstName: typeof user.firstName === "string" ? user.firstName : "",
                lastName: typeof user.lastName === "string" ? user.lastName : "",
                email: typeof user.email === "string" ? user.email : "",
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

const getStoredMemberSince = (): string | null => {
    try {
        const storedUser = localStorage.getItem("lifeSwapUser");
        if (!storedUser) return null;
        const parsed: unknown = JSON.parse(storedUser);
        if (!parsed || typeof parsed !== "object" || !("createdAt" in parsed)) return null;
        const createdAt = parsed.createdAt;
        return typeof createdAt === "string" && !Number.isNaN(Date.parse(createdAt)) ? createdAt : null;
    } catch {
        return null;
    }
};

const getApiErrorMessage = (body: unknown): string | null => {
    if (body && typeof body === "object" && "message" in body && typeof body.message === "string") {
        return body.message;
    }
    return null;
};

const getProfileSnapshot = (profile: UserProfile) =>
    JSON.stringify({
        firstName: profile.firstName,
        lastName: profile.lastName,
        gender: profile.gender,
        bio: profile.bio,
        occupation: profile.occupation,
        location: profile.location,
        avatarUrl: profile.avatarUrl,
        preferences: profile.preferences,
        preferredCounties: profile.preferredCounties,
        activities: profile.activities,
    });

export default function ProfilePage({ onLogout, onNavigate }: ProfilePageProps) {
    const availableCounties = useCounties();
    const [profile, setProfile] = useState<UserProfile>(getInitialProfile);
    const [savedProfile, setSavedProfile] = useState<UserProfile>(getInitialProfile);
    const [memberSince] = useState<string | null>(getStoredMemberSince);
    const [savedSnapshot, setSavedSnapshot] = useState(
        () => getProfileSnapshot(getInitialProfile())
    );
    const hasUnsavedChanges = getProfileSnapshot(profile) !== savedSnapshot;
    const [isLoading, setIsLoading] = useState(true);
    const [profileLoadError, setProfileLoadError] = useState("");
    const [profileReloadKey, setProfileReloadKey] = useState(0);
    const [isSaving, setIsSaving] = useState(false);
    const [isUpdatingInfo, setIsUpdatingInfo] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
    const [hasHome, setHasHome] = useState(false);
    const [userHome, setUserHome] = useState<ProfileHome | null>(null);
    const [homeAvailability, setHomeAvailability] = useState<AvailabilityPeriod[] | null>(null);
    const [activeTab, setActiveTab] = useState("overview");

    const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
    const [editForm, setEditForm] = useState({
        firstName: "",
        lastName: "",
        gender: null as "Male" | "Female" | null,
        bio: "",
        occupation: "",
        location: "",
        avatarUrl: "",
    });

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
            setIsLoading(false);
            setProfileLoadError("We couldn't identify your account. Please sign in again.");
            return;
        }

        const controller = new AbortController();
        const fetchProfile = async () => {
            setIsLoading(true);
            setProfileLoadError("");
            try {
                const [profileRes, homeRes] = await Promise.all([
                    fetch(`${API_URL}/api/v1/users/${userIdNum}/profile`, {
                        headers: getAuthHeaders(),
                        signal: controller.signal,
                    }),
                    fetch(`${API_URL}/api/v1/homes/mine`, {
                        headers: getAuthHeaders(),
                        signal: controller.signal,
                    }).catch(() => null),
                ]);

                if (profileRes.status === 401) {
                    clearStoredAuth();
                    onLogout?.();
                    return;
                }
                if (!profileRes.ok) {
                    throw new Error(`Couldn't load your profile (${profileRes.status}).`);
                }
                {
                    const data: Partial<UserProfile> & { hasHome?: boolean } = await profileRes.json();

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
                    setSavedProfile(updatedProfile);
                    setSavedSnapshot(getProfileSnapshot(updatedProfile));
                    setHasHome(Boolean(data.hasHome));
                }

                if (homeRes && homeRes.ok) {
                    const homes: ProfileHome[] = await homeRes.json();
                    if (homes.length > 0) {
                        setHasHome(true);
                        setUserHome(homes[0]);
                        try {
                            const periods = await getHomeAvailability(homes[0].id, controller.signal);
                            if (!controller.signal.aborted) setHomeAvailability(periods);
                        } catch {
                            if (!controller.signal.aborted) setHomeAvailability(null);
                        }
                    } else if (homeRes.status === 200) {
                        setHasHome(false);
                        setUserHome(null);
                        setHomeAvailability([]);
                    }
                }
            } catch (err) {
                if (!controller.signal.aborted) {
                    setProfileLoadError(err instanceof Error ? err.message : "Could not load your profile.");
                }
            } finally {
                if (!controller.signal.aborted) setIsLoading(false);
            }
        };

        void fetchProfile();
        return () => controller.abort();
    }, [onLogout, profileReloadKey]);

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

    const handleOpenEditModal = () => {
        setEditForm({
            firstName: profile.firstName,
            lastName: profile.lastName,
            gender: profile.gender,
            bio: profile.bio,
            occupation: profile.occupation || "",
            location: profile.location,
            avatarUrl: profile.avatarUrl || "",
        });
        setIsEditProfileOpen(true);
    };

    const handleSaveEditModal = async (e: React.FormEvent) => {
        e.preventDefault();

        const userId = profile.userId || getStoredUserId();
        if (!userId) {
            setStatusMessage({
                type: "error",
                text: "Please register or log in before saving your profile.",
            });
            return;
        }

        const newFirstName = editForm.firstName.trim() || profile.firstName;
        const newLastName = editForm.lastName.trim() || profile.lastName;
        const newGender = editForm.gender;
        const newBio = editForm.bio.trim();
        const newOccupation = editForm.occupation.trim();
        const newLocation = editForm.location.trim();
        const newAvatarUrl = editForm.avatarUrl.trim();

        setIsUpdatingInfo(true);
        setStatusMessage(null);

        try {
            const response = await fetch(`${API_URL}/api/v1/users/${userId}/profile`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    ...getAuthHeaders(),
                },
                body: JSON.stringify({
                    firstName: newFirstName,
                    lastName: newLastName,
                    gender: newGender,
                    bio: newBio,
                    occupation: newOccupation,
                    location: newLocation,
                    avatarUrl: newAvatarUrl,
                    preferences: profile.preferences,
                    preferredCounties: profile.preferredCounties,
                    activities: profile.activities,
                }),
            });

            if (response.status === 401) {
                clearStoredAuth();
                onLogout?.();
                return;
            }

            if (!response.ok) {
                const errData: unknown = await response.json().catch(() => null);
                throw new Error(getApiErrorMessage(errData) || "Failed to update profile info.");
            }

            const data: Partial<UserProfile> | null = await response.json().catch(() => null);

            try {
                const storedUser = localStorage.getItem("lifeSwapUser");
                if (storedUser) {
                    const parsed: unknown = JSON.parse(storedUser);
                    const user = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
                    localStorage.setItem("lifeSwapUser", JSON.stringify({
                        ...user,
                        firstName: newFirstName,
                        lastName: newLastName,
                    }));
                }
            } catch {}

            const updatedProfile: UserProfile = {
                ...profile,
                userId: data?.userId || userId,
                firstName: data?.firstName ?? newFirstName,
                lastName: data?.lastName ?? newLastName,
                gender: data?.gender ?? newGender,
                bio: data?.bio ?? newBio,
                occupation: data?.occupation ?? newOccupation,
                location: data?.location ?? newLocation,
                avatarUrl: data?.avatarUrl ?? newAvatarUrl,
                preferences: Array.isArray(data?.preferences)
                    ? data.preferences
                    : profile.preferences,
                preferredCounties: Array.isArray(data?.preferredCounties)
                    ? data.preferredCounties
                    : profile.preferredCounties,
                activities: Array.isArray(data?.activities)
                    ? data.activities
                    : profile.activities,
            };
            setProfile(updatedProfile);
            setSavedProfile(updatedProfile);
            setSavedSnapshot(getProfileSnapshot(updatedProfile));


            setStatusMessage({
                type: "success",
                text: "Profile info updated successfully!",
            });
            setIsEditProfileOpen(false);
        } catch (err: unknown) {
            const errorMsg = err instanceof Error ? err.message : "Could not connect to backend server.";
            setStatusMessage({
                type: "error",
                text: errorMsg,
            });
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
    const completionItems = [
        { label: "Full name", complete: Boolean(profile.firstName.trim() && profile.lastName.trim()) },
        { label: "Location", complete: hasLocation },
        { label: "Introduction", complete: Boolean(profile.bio.trim()) },
        { label: "Occupation", complete: Boolean(profile.occupation.trim()) },
        { label: "Profile photo", complete: Boolean(profile.avatarUrl.trim()) },
        { label: "Home listing", complete: hasHome },
        { label: "Three preferences", complete: hasEnoughPreferences },
        { label: "Host activity", complete: hasEnoughActivities },
    ];
    const profileCompletion = Math.round(
        (completionItems.filter((item) => item.complete).length / completionItems.length) * 100,
    );
    const incompleteProfileItems = completionItems.filter((item) => !item.complete).map((item) => item.label);
    const missingRequirements = [
        !hasHome ? "home" : null,
        !hasEnoughPreferences ? "preferences (need at least 3)" : null,
        !hasEnoughActivities ? "host activities (need at least 1)" : null,
        !hasLocation ? "location" : null,
    ].filter((item): item is string => item !== null);

    const handleSaveAll = async () => {
        setStatusMessage(null);

        const userId = profile.userId || getStoredUserId();
        if (!userId) {
            setStatusMessage({
                type: "error",
                text: "Please register or log in before saving your profile.",
            });
            return;
        }

        if (!hasLocation) {
            setStatusMessage({
                type: "error",
                text: "Please provide your city & country before saving.",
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
                    avatarUrl: profile.avatarUrl,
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
                        text: "Session expired or unauthorized. Please log in again.",
                    });
                    return;
                }
                const errData: unknown = await response.json().catch(() => null);
                throw new Error(getApiErrorMessage(errData) || "Failed to save profile changes.");
            }
            setSavedSnapshot(getProfileSnapshot(profile));
            setSavedProfile(profile);
            if (isReadyForMatching) {
                setStatusMessage({
                    type: "success",
                    text: "Profile saved successfully! Your profile is ready for Life Swap matching.",
                });
            } else {
                setStatusMessage({
                    type: "success",
                    text: `Profile saved! You can't match yet because you didn't add your ${missingRequirements.join(", ")}.`,
                });
            }
        } catch (err: unknown) {
            const errorMsg = err instanceof Error ? err.message : "Could not connect to backend server.";
            setStatusMessage({
                type: "error",
                text: errorMsg,
            });
        } finally {
            setIsSaving(false);
        }
    };

    const handleDiscardChanges = () => {
        setProfile(savedProfile);
        setStatusMessage(null);
    };

    return (
        <main className="profile-page min-h-screen bg-background text-foreground">
            <div className="profile-page-shell">
                <header className="profile-page-header">
                    <div>
                        <p className="profile-eyebrow">YOUR LIFESWAP IDENTITY</p>
                        <h1>My Profile</h1>
                        <p>Manage your identity and make your next home exchange happen.</p>
                    </div>
                    {!isLoading && !profileLoadError && (
                        <Badge className={isReadyForMatching ? "profile-status profile-status-ready" : "profile-status"}>
                            {isReadyForMatching ? "Eligible for matching" : "Profile in progress"}
                        </Badge>
                    )}
                </header>

                {isLoading ? (
                    <div className="profile-state" role="status">
                        <Loader2 className="size-5 animate-spin text-primary" />
                        <span>Loading your profile...</span>
                    </div>
                ) : profileLoadError ? (
                    <Alert variant="destructive" className="profile-load-error">
                        <AlertCircle className="size-4" />
                        <AlertTitle>We couldn't load your profile</AlertTitle>
                        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                            <span>{profileLoadError}</span>
                            <Button size="sm" variant="outline" onClick={() => setProfileReloadKey((key) => key + 1)}>
                                Try again
                            </Button>
                        </AlertDescription>
                    </Alert>
                ) : (
                    <>
                        {statusMessage && (
                            <Alert
                                variant={statusMessage.type === "error" ? "destructive" : "default"}
                                className={statusMessage.type === "success" ? "profile-success-alert" : ""}
                            >
                                {statusMessage.type === "success" ? (
                                    <CheckCircle2 className="size-4 text-primary" />
                                ) : (
                                    <AlertCircle className="size-4" />
                                )}
                                <AlertTitle>{statusMessage.type === "success" ? "Saved" : "Needs attention"}</AlertTitle>
                                <AlertDescription>{statusMessage.text}</AlertDescription>
                            </Alert>
                        )}

                        <section className="profile-completion" aria-label="Profile completion">
                            <div className="profile-completion-top">
                                <div className="profile-completion-copy">
                                    <span className="profile-completion-icon">
                                        {isReadyForMatching ? <CheckCircle2 className="size-5" /> : <Sparkles className="size-5" />}
                                    </span>
                                    <div>
                                        <h2>Profile completion</h2>
                                        <p>{isReadyForMatching ? "Your profile is ready to find a match." : "Complete the matching essentials to become eligible."}</p>
                                    </div>
                                </div>
                                <div className="profile-completion-status">
                                    <strong>{profileCompletion}%</strong>
                                    <span>{isReadyForMatching ? "Matching eligible" : "Not yet eligible"}</span>
                                </div>
                            </div>
                            <div
                                className="profile-progress-track"
                                role="progressbar"
                                aria-label="Profile completion"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={profileCompletion}
                            >
                                <span style={{ width: profileCompletion + "%" }} />
                            </div>
                            <p className="profile-completion-missing">
                                {incompleteProfileItems.length
                                    ? "Still to add: " + incompleteProfileItems.join(", ")
                                    : "All profile details are complete."}
                            </p>
                        </section>

                        <section className="profile-overview" aria-label="Profile overview">
                            <div className="profile-avatar">
                                {profile.avatarUrl ? (
                                    <img src={profile.avatarUrl} alt={profile.firstName + " " + profile.lastName} />
                                ) : profile.firstName || profile.lastName ? (
                                    <span>{(profile.firstName[0] || "") + (profile.lastName[0] || "")}</span>
                                ) : (
                                    <UserRound className="size-9" />
                                )}
                            </div>
                            <div className="profile-overview-copy">
                                <p className="profile-overline">YOUR PROFILE</p>
                                <h2>{profile.firstName || profile.lastName ? (profile.firstName + " " + profile.lastName).trim() : "Add your name"}</h2>
                                <div className="profile-overview-meta">
                                    {profile.occupation && <span><Briefcase className="size-4" />{profile.occupation}</span>}
                                    {profile.location && <span><MapPin className="size-4" />{profile.location}</span>}
                                    {profile.gender && <span><User className="size-4" />{profile.gender}</span>}
                                    {memberSince && <span><CalendarDays className="size-4" />Member since {new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(new Date(memberSince))}</span>}
                                </div>
                                {profile.bio && <p className="profile-overview-bio">{profile.bio}</p>}
                            </div>
                            <Button variant="outline" size="sm" onClick={handleOpenEditModal} className="profile-edit-button">
                                <Edit3 className="size-4" />
                                Edit profile
                            </Button>
                        </section>

                        <Tabs value={activeTab} onValueChange={setActiveTab} className="profile-tabs">
                            <TabsList className="profile-tab-list" aria-label="Profile sections">
                                <TabsTrigger value="overview"><UserRound className="size-4" />Overview</TabsTrigger>
                                <TabsTrigger value="preferences"><Compass className="size-4" />Preferences</TabsTrigger>
                                <TabsTrigger value="activities"><CalendarCheck className="size-4" />Host Activities</TabsTrigger>
                            </TabsList>

                            <TabsContent value="overview" className="profile-tab-panel">
                                <div className="profile-overview-grid">
                                    <Card className="profile-section-card profile-about-card">
                                        <CardHeader>
                                            <div className="profile-section-heading">
                                                <span className="profile-section-icon"><User className="size-4" /></span>
                                                <div>
                                                    <CardTitle>About me</CardTitle>
                                                    <CardDescription>A little about the person behind the home.</CardDescription>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="profile-about-content">
                                            <p className={profile.bio ? "profile-bio" : "profile-empty-copy"}>
                                                {profile.bio || "Add a short introduction to help future exchange partners get to know you."}
                                            </p>
                                            <div className="profile-detail-list">
                                                <div><Briefcase className="size-4" /><span><small>Occupation</small>{profile.occupation || "Not provided"}</span></div>
                                                <div><MapPin className="size-4" /><span><small>Location</small>{profile.location || "Not provided"}</span></div>
                                                {profile.gender && <div><User className="size-4" /><span><small>Gender</small>{profile.gender}</span></div>}
                                            </div>
                                        </CardContent>
                                    </Card>

                                    <Card className="profile-section-card profile-home-card">
                                        <CardHeader>
                                            <div className="profile-section-heading">
                                                <span className="profile-section-icon"><House className="size-4" /></span>
                                                <div>
                                                    <CardTitle>My home</CardTitle>
                                                    <CardDescription>Your place in the exchange.</CardDescription>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent>
                                            {userHome ? (
                                                <>
                                                    <div className="profile-home-image">
                                                        {userHome.primaryPhotoUrl ? (
                                                            <img
                                                                src={userHome.primaryPhotoUrl.startsWith("http") ? userHome.primaryPhotoUrl : API_URL + userHome.primaryPhotoUrl}
                                                                alt={userHome.title}
                                                            />
                                                        ) : (
                                                            <ImageIcon className="size-8" />
                                                        )}
                                                    </div>
                                                    <h3 className="profile-home-title">{userHome.title}</h3>
                                                    <p className="profile-home-location"><MapPin className="size-4" />{userHome.city}, {getCountyName(userHome.county)}</p>
                                                    <div className="profile-home-facts">
                                                        <span>{userHome.housingType}</span>
                                                        <span>Up to {userHome.guestCapacity} guests</span>
                                                    </div>
                                                    {userHome.description && <p className="profile-home-description">{userHome.description}</p>}
                                                    {(userHome.amenities?.length ?? 0) > 0 && (
                                                        <div className="profile-home-amenities" aria-label="Home amenities">
                                                            {userHome.amenities?.slice(0, 4).map((amenity) => <span key={amenity}>{amenity}</span>)}
                                                            {(userHome.amenities?.length ?? 0) > 4 && <span>+{(userHome.amenities?.length ?? 0) - 4}</span>}
                                                        </div>
                                                    )}
                                                    <div className="profile-availability">
                                                        <CalendarCheck className="size-4" />
                                                        {homeAvailability === null
                                                            ? "Availability details unavailable"
                                                            : homeAvailability.length === 0
                                                                ? "No availability dates added"
                                                                : homeAvailability.length + (homeAvailability.length === 1 ? " availability period" : " availability periods")}
                                                    </div>
                                                </>
                                            ) : (
                                                <div className="profile-home-empty">
                                                    <House className="size-7" />
                                                    <p>{hasHome ? "Your home listing is available." : "Add a home listing to take part in exchanges."}</p>
                                                </div>
                                            )}
                                            {onNavigate && (
                                                <Button variant="outline" size="sm" className="profile-home-action" onClick={() => onNavigate("my-home")}>
                                                    {userHome ? "View or edit home" : "Add your home"}
                                                    <ArrowUpRight className="size-4" />
                                                </Button>
                                            )}
                                        </CardContent>
                                    </Card>

                                    <Card className="profile-section-card profile-travel-card">
                                        <CardHeader>
                                            <div className="profile-section-heading">
                                                <span className="profile-section-icon"><Compass className="size-4" /></span>
                                                <div>
                                                    <CardTitle>Travel preferences</CardTitle>
                                                    <CardDescription>Interests and places you selected for matching.</CardDescription>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="profile-travel-content">
                                            <div>
                                                <h3>Interests</h3>
                                                {profile.preferences.length ? (
                                                    <div className="profile-chip-list">
                                                        {profile.preferences.map((preference) => <Badge key={preference} variant="secondary">{preference}</Badge>)}
                                                    </div>
                                                ) : <p className="profile-empty-copy">No interests selected yet.</p>}
                                            </div>
                                            <div>
                                                <h3>Preferred destinations</h3>
                                                {profile.preferredCounties.length ? (
                                                    <div className="profile-chip-list">
                                                        {profile.preferredCounties.map((county) => <Badge key={county} variant="outline">{getCountyName(county)}</Badge>)}
                                                    </div>
                                                ) : <p className="profile-empty-copy">No preferred counties selected.</p>}
                                            </div>
                                            <Button variant="ghost" size="sm" onClick={() => setActiveTab("preferences")}>Edit preferences</Button>
                                        </CardContent>
                                    </Card>

                                    <Card className="profile-section-card profile-account-card">
                                        <CardHeader>
                                            <div className="profile-section-heading">
                                                <span className="profile-section-icon"><ShieldCheck className="size-4" /></span>
                                                <div>
                                                    <CardTitle>Account</CardTitle>
                                                    <CardDescription>Account details available for this profile.</CardDescription>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="profile-account-email">
                                                <Mail className="size-4" />
                                                <span><small>Email address</small>{profile.email || "Not available"}</span>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>
                            </TabsContent>

                            <TabsContent value="preferences" className="profile-tab-panel profile-tab-panel-narrow">
                                <Card className="profile-section-card">
                                    <CardHeader>
                                        <div className="profile-section-heading">
                                            <span className="profile-section-icon"><Sparkles className="size-4" /></span>
                                            <div>
                                                <CardTitle>Travel preferences</CardTitle>
                                                <CardDescription>Select at least three interests to help the matching system find like-minded members.</CardDescription>
                                            </div>
                                        </div>
                                        <Badge variant={hasEnoughPreferences ? "secondary" : "outline"} className="profile-count-badge">
                                            {profile.preferences.length} selected · 3 needed
                                        </Badge>
                                    </CardHeader>
                                    <CardContent className="profile-preferences-content">
                                        <div className="profile-selected-preferences">
                                            <h3>Selected interests</h3>
                                            {profile.preferences.length ? (
                                                <div className="profile-chip-list">
                                                    {profile.preferences.map((tag) => (
                                                        <button key={tag} type="button" className="profile-selected-chip" onClick={() => handleTogglePreference(tag)} aria-label={"Remove " + tag}>
                                                            {tag}<X className="size-3.5" />
                                                        </button>
                                                    ))}
                                                </div>
                                            ) : <p className="profile-empty-copy">Choose interests below to personalize your exchange.</p>}
                                        </div>

                                        <div className="profile-preference-categories">
                                            {CURATED_PREFERENCES.map((category) => (
                                                <section key={category.category} className="profile-preference-category">
                                                    <h3>{category.category}</h3>
                                                    <div className="profile-preference-options">
                                                        {category.tags.map((tag) => {
                                                            const selected = profile.preferences.includes(tag);
                                                            return (
                                                                <button
                                                                    key={tag}
                                                                    type="button"
                                                                    aria-pressed={selected}
                                                                    onClick={() => handleTogglePreference(tag)}
                                                                    className={selected ? "profile-preference-option selected" : "profile-preference-option"}
                                                                >
                                                                    {selected && <Check className="size-3.5" />}
                                                                    {tag}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </section>
                                            ))}
                                        </div>

                                        <form onSubmit={handleAddCustomTag} className="profile-custom-preference">
                                            <Label htmlFor="customPreference">Add another interest</Label>
                                            <div>
                                                <Input
                                                    id="customPreference"
                                                    placeholder="e.g. Specialty coffee"
                                                    value={customTagInput}
                                                    onChange={(event) => setCustomTagInput(event.target.value)}
                                                />
                                                <Button type="submit" variant="outline" size="sm" disabled={!customTagInput.trim()}>
                                                    <Plus className="size-4" />Add
                                                </Button>
                                            </div>
                                        </form>
                                    </CardContent>
                                </Card>

                                <Card className="profile-section-card">
                                    <CardHeader>
                                        <div className="profile-section-heading">
                                            <span className="profile-section-icon"><MapPinned className="size-4" /></span>
                                            <div>
                                                <CardTitle>Preferred destinations</CardTitle>
                                                <CardDescription>Choose counties where you would like to exchange homes.</CardDescription>
                                            </div>
                                        </div>
                                        <Badge variant="outline" className="profile-count-badge">{profile.preferredCounties.length} selected</Badge>
                                    </CardHeader>
                                    <CardContent className="profile-destinations-content">
                                        <RomaniaCountyMap selectedCounties={profile.preferredCounties} onToggle={handleTogglePreferredCounty} />
                                        <div className="profile-destination-list" role="group" aria-label="Romanian counties">
                                            {availableCounties.map((county) => {
                                                const selected = profile.preferredCounties.includes(county.id);
                                                return (
                                                    <button
                                                        key={county.id}
                                                        type="button"
                                                        aria-pressed={selected}
                                                        onClick={() => handleTogglePreferredCounty(county.id)}
                                                        className={selected ? "profile-destination-option selected" : "profile-destination-option"}
                                                    >
                                                        {selected && <Check className="size-3.5" />}
                                                        <span>{county.name}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </CardContent>
                                </Card>

                                <div className="profile-tab-actions">
                                    <Button variant="outline" size="sm" onClick={handleDiscardChanges} disabled={!hasUnsavedChanges || isSaving}>Cancel</Button>
                                    <Button size="sm" onClick={() => void handleSaveAll()} disabled={!hasUnsavedChanges || isSaving}>
                                        {isSaving && <Loader2 className="size-4 animate-spin" />}
                                        Save changes
                                    </Button>
                                </div>
                            </TabsContent>

                            <TabsContent value="activities" className="profile-tab-panel profile-tab-panel-narrow">
                                <Card className="profile-section-card">
                                    <CardHeader>
                                        <div className="profile-section-heading">
                                            <span className="profile-section-icon"><CalendarCheck className="size-4" /></span>
                                            <div>
                                                <CardTitle>Host activities</CardTitle>
                                                <CardDescription>Share places, routines and experiences your exchange partner can enjoy.</CardDescription>
                                            </div>
                                        </div>
                                        <Button size="sm" onClick={() => handleOpenActivityModal(null)} className="profile-add-activity">
                                            <Plus className="size-4" />Add activity
                                        </Button>
                                    </CardHeader>
                                    <CardContent>
                                        {profile.activities.length === 0 ? (
                                            <div className="profile-activities-empty">
                                                <CalendarCheck className="size-8" />
                                                <h3>No host activities yet</h3>
                                                <p>Add a local recommendation or experience to help your exchange partner feel at home.</p>
                                                <Button size="sm" onClick={() => handleOpenActivityModal(null)}><Plus className="size-4" />Add your first activity</Button>
                                            </div>
                                        ) : (
                                            <div className="profile-activities-grid">
                                                {profile.activities.map((activity, index) => (
                                                    <article className="profile-activity-card" key={activity.id ?? activity.title + index}>
                                                        <div className="profile-activity-card-top">
                                                            <span className="profile-activity-category">{activity.category || "General"}</span>
                                                            <div>
                                                                <Button variant="ghost" size="icon-sm" aria-label={"Edit " + activity.title} onClick={() => handleOpenActivityModal(index)}>
                                                                    <Edit3 className="size-4" />
                                                                </Button>
                                                                <Button variant="ghost" size="icon-sm" aria-label={"Delete " + activity.title} onClick={() => handleDeleteActivity(index)}>
                                                                    <Trash2 className="size-4" />
                                                                </Button>
                                                            </div>
                                                        </div>
                                                        <h3>{activity.title}</h3>
                                                        <p>{activity.description || "No additional details provided."}</p>
                                                    </article>
                                                ))}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                                <div className="profile-tab-actions">
                                    <Button variant="outline" size="sm" onClick={handleDiscardChanges} disabled={!hasUnsavedChanges || isSaving}>Cancel</Button>
                                    <Button size="sm" onClick={() => void handleSaveAll()} disabled={!hasUnsavedChanges || isSaving}>
                                        {isSaving && <Loader2 className="size-4 animate-spin" />}
                                        Save changes
                                    </Button>
                                </div>
                            </TabsContent>
                        </Tabs>
                    </>
                )}
            </div>
            <Dialog open={isEditProfileOpen} onOpenChange={setIsEditProfileOpen}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle>Edit Profile Information</DialogTitle>
                        <DialogDescription>
                            Update your personal details and location visible to prospective swap partners.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSaveEditModal} className="space-y-4 py-2">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="firstName">First Name</Label>
                                <Input
                                    id="firstName"
                                    value={editForm.firstName}
                                    onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="lastName">Last Name</Label>
                                <Input
                                    id="lastName"
                                    value={editForm.lastName}
                                    onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Gender</Label>
                            <RadioGroup
                                value={editForm.gender ?? ""}
                                onValueChange={(value) => setEditForm({
                                    ...editForm,
                                    gender: value as "Male" | "Female",
                                })}
                                className="flex gap-6"
                            >
                                <div className="flex items-center gap-2">
                                    <RadioGroupItem value="Male" id="gender-male" />
                                    <Label htmlFor="gender-male">Male</Label>
                                </div>
                                <div className="flex items-center gap-2">
                                    <RadioGroupItem value="Female" id="gender-female" />
                                    <Label htmlFor="gender-female">Female</Label>
                                </div>
                            </RadioGroup>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="bio">About Me & Daily Routine</Label>
                            <Textarea
                                id="bio"
                                rows={3}
                                placeholder="Describe your lifestyle, routine, hobbies, and what you love about your daily life..."
                                value={editForm.bio}
                                onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="occupation">Occupation / Profession</Label>
                                <Input
                                    id="occupation"
                                    placeholder="e.g. Software Engineer, Designer, Teacher"
                                    value={editForm.occupation}
                                    onChange={(e) => setEditForm({ ...editForm, occupation: e.target.value })}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="location">City & Country <span className="text-destructive">*</span></Label>
                                <Input
                                    id="location"
                                    placeholder="e.g. Cluj-Napoca, Romania"
                                    value={editForm.location}
                                    onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
                                    required
                                    className={!editForm.location.trim() ? "border-destructive focus-visible:ring-destructive" : ""}
                                />
                                {!editForm.location.trim() && (
                                    <p className="text-xs text-destructive font-medium">City & Country is required</p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="avatarUrl">Avatar Image URL (Optional)</Label>
                            <Input
                                id="avatarUrl"
                                placeholder="https://example.com/photo.jpg"
                                value={editForm.avatarUrl}
                                onChange={(e) => setEditForm({ ...editForm, avatarUrl: e.target.value })}
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" onClick={() => setIsEditProfileOpen(false)} disabled={isUpdatingInfo}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={isUpdatingInfo} className="gap-2">
                                {isUpdatingInfo && <Loader2 className="size-4 animate-spin" />}
                                Update Info
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={isActivityModalOpen} onOpenChange={setIsActivityModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {activityForm.index !== null ? "Edit Host Activity" : "Add Host Activity"}
                        </DialogTitle>
                        <DialogDescription>
                            Share an experience, routine, or access pass that your swap partner will enjoy during the life swap.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSaveActivityModal} className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="actTitle">Activity Title</Label>
                            <Input
                                id="actTitle"
                                placeholder="e.g. Access to local bouldering gym & community meetups"
                                value={activityForm.title}
                                onChange={(e) => setActivityForm({ ...activityForm, title: e.target.value })}
                                required
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="actCategory">Category</Label>
                            <NativeSelect
                                id="actCategory"
                                value={activityForm.category}
                                onChange={(e) => setActivityForm({ ...activityForm, category: e.target.value })}
                            >
                                {ACTIVITY_CATEGORIES.map((cat) => (
                                    <NativeSelectOption key={cat} value={cat}>
                                        {cat}
                                    </NativeSelectOption>
                                ))}
                            </NativeSelect>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="actDesc">Details for Swap Partner</Label>
                            <Textarea
                                id="actDesc"
                                rows={3}
                                placeholder="Where is it, what to expect, and how do they participate? (e.g. The guest pass card is on the kitchen counter, open 7 AM - 10 PM daily)..."
                                value={activityForm.description}
                                onChange={(e) => setActivityForm({ ...activityForm, description: e.target.value })}
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" onClick={() => setIsActivityModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit">
                                {activityForm.index !== null ? "Update Activity" : "Add Activity"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </main>
    );

}
