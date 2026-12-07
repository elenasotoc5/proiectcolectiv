import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getAuthHeaders } from "@/lib/auth";
import type { Conversation } from "./chatApi";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");

interface PublicProfile {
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
    const [profile, setProfile] = useState<PublicProfile | null>(null);
    const [error, setError] = useState("");
    const { otherUserId, otherUserName, otherUserAvatarUrl } = conversation;

    useEffect(() => {
        const controller = new AbortController();
        fetch(`${API_URL}/api/v1/users/${otherUserId}/profile`, {
            headers: getAuthHeaders(),
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) throw new Error("Could not load the profile");
                return response.json();
            })
            .then(({ bio, occupation, location }: PublicProfile) => {
                if (!controller.signal.aborted) setProfile({ bio, occupation, location });
            })
            .catch(() => {
                if (!controller.signal.aborted) setError("Could not load the profile");
            });
        return () => controller.abort();
    }, [otherUserId]);

    return (
        <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
            <DialogContent>
                <DialogHeader className="gap-3">
                    <Avatar className="size-16">
                        <AvatarImage src={otherUserAvatarUrl ?? undefined} alt="" />
                        <AvatarFallback><UserRound className="size-6" /></AvatarFallback>
                    </Avatar>
                    <DialogTitle>{otherUserName || "Other participant"}</DialogTitle>
                    <DialogDescription>Public profile</DialogDescription>
                </DialogHeader>
                {profile ? (
                    <div className="space-y-2 break-words text-sm">
                        {profile.occupation && <p className="font-medium">{profile.occupation}</p>}
                        {profile.location && <p className="text-muted-foreground">{profile.location}</p>}
                        {profile.bio && <p className="whitespace-pre-wrap">{profile.bio}</p>}
                    </div>
                ) : error ? (
                    <p role="alert" className="text-sm text-destructive">{error}</p>
                ) : (
                    <p role="status" className="text-sm text-muted-foreground">Loading profile...</p>
                )}
            </DialogContent>
        </Dialog>
    );
}
