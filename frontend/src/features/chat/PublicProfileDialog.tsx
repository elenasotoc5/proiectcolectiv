import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import i18n from "i18next";
import { useTranslation } from "react-i18next";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useProfileLabels } from "@/features/profile/profileLabels";
import { getAuthHeaders } from "@/lib/auth";
import type { Conversation } from "./chatApi";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

interface PublicProfile {
    gender?: "Male" | "Female" | null;
    bio?: string;
    occupation?: string;
    location?: string;
}

export default function PublicProfileDialog({
    conversation,
    onClose,
}: {
    conversation: Conversation;
    onClose: () => void;
}) {
    const { t } = useTranslation();
    const { genderLabel } = useProfileLabels();
    const [profile, setProfile] = useState<PublicProfile | null>(null);
    const [error, setError] = useLocalizedMessage();
    const { otherUserId, otherUserName, otherUserAvatarUrl } = conversation;

    useEffect(() => {
        const controller = new AbortController();
        fetch(`${API_URL}/api/v1/users/${otherUserId}/public-profile`, {
            headers: getAuthHeaders(),
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error(i18n.t("chat.loadProfileFailed"));
                return response.json();
            })
            .then((data: Record<string, unknown>) => {
                if (!controller.signal.aborted) {
                    const gender = data.gender === "Male" || data.gender === "Female" ? data.gender : null;
                    setProfile({
                        gender,
                        bio: typeof data.bio === "string" ? data.bio : undefined,
                        occupation: typeof data.occupation === "string" ? data.occupation : undefined,
                        location: typeof data.location === "string" ? data.location : undefined,
                    });
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) setError(() => i18n.t("chat.loadProfileFailed"));
            });
        return () => controller.abort();
    }, [otherUserId, setError]);

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent>
                <DialogHeader className="gap-3">
                    <Avatar className="size-16">
                        <AvatarImage src={otherUserAvatarUrl ?? undefined} alt="" />
                        <AvatarFallback><UserRound className="size-6" /></AvatarFallback>
                    </Avatar>
                    <DialogTitle>{otherUserName || t("chat.otherParticipant")}</DialogTitle>
                    <DialogDescription>{t("chat.publicProfile")}</DialogDescription>
                </DialogHeader>
                {profile ? (
                    <div className="space-y-2 break-words text-sm">
                        {profile.occupation && <p className="font-medium">{profile.occupation}</p>}
                        {profile.gender && (
                            <p className="text-muted-foreground">
                                {t("profile.card.genderLine", { gender: genderLabel(profile.gender) })}
                            </p>
                        )}
                        {profile.location && <p className="text-muted-foreground">{profile.location}</p>}
                        {profile.bio && <p className="whitespace-pre-wrap">{profile.bio}</p>}
                    </div>
                ) : error ? (
                    <p role="alert" className="text-sm text-destructive">{error}</p>
                ) : (
                    <p role="status" className="text-sm text-muted-foreground">{t("chat.loadingProfile")}</p>
                )}
            </DialogContent>
        </Dialog>
    );
}
