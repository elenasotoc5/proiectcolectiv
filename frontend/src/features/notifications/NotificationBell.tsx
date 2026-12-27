import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeftRight, Bell, Check, CheckCheck, CircleCheck, CircleX, Heart, HeartHandshake, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { NotificationItem } from "./notificationsApi";
import type { useNotifications } from "./useNotifications";
import "./NotificationBell.css";

const icons = {
    HOME_LIKED: Heart,
    MUTUAL_MATCH: HeartHandshake,
    SWAP_RECEIVED: ArrowLeftRight,
    SWAP_ACCEPTED: CircleCheck,
    SWAP_REJECTED: CircleX,
    MESSAGE_RECEIVED: MessageCircle,
};

interface Props {
    inbox: ReturnType<typeof useNotifications>;
    onSelect: (item: NotificationItem) => void;
}

export default function NotificationBell({ inbox, onSelect }: Props) {
    const { t, i18n } = useTranslation();
    const [open, setOpen] = useState(false);
    const { count, items, loading, saving, error, hasMore, read, load } = inbox;
    const busy = loading || saving;
    const dateFormat = new Intl.DateTimeFormat(i18n.language, { dateStyle: "medium", timeStyle: "short" });

    function toggle(value: boolean) {
        setOpen(value);
        inbox.onOpenChange(value);
    }

    async function select(item: NotificationItem) {
        if (!item.read && !await read(item.id)) return;
        toggle(false);
        onSelect(item);
    }

    return (
        <Popover open={open} onOpenChange={toggle}>
            <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" title={t("notifications.title")}
                        aria-label={count ? t("notifications.unread", { count }) : t("notifications.title")}
                        className="size-9 rounded-full text-[#305741] hover:bg-[#edf7f0] hover:text-[#176745]">
                    <span className="relative">
                        <Bell className="size-5" />
                        {count > 0 && <span className="notification-dot" aria-hidden="true" />}
                    </span>
                </Button>
            </PopoverTrigger>
            <PopoverContent side="bottom" align="start" collisionPadding={12}
                            aria-label={t("notifications.title")} className="notification-panel">
                <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                    <h2 className="text-sm font-bold">{t("notifications.title")}</h2>
                    {count > 0 && (
                        <Button variant="ghost" disabled={busy} onClick={() => read()} className="text-emerald-800">
                            <CheckCheck />{t("notifications.markAll")}
                        </Button>
                    )}
                </div>
                {error && (
                    <div className="p-3 text-center text-red-800" role="alert">
                        {t(`notifications.${error}`)}
                        {error === "loadError" && (
                            <Button variant="link" onClick={() => load()}>{t("notifications.retry")}</Button>
                        )}
                    </div>
                )}
                <div className="min-h-0 overflow-y-auto" aria-busy={busy}>
                    {!loading && !error && !items.length && (
                        <p className="p-7 text-center text-muted-foreground">{t("notifications.empty")}</p>
                    )}
                    {items.map(item => {
                        const Icon = icons[item.type];
                        return (
                            <div key={item.id} className="notification-row" data-unread={!item.read}>
                                <button type="button" className="flex min-w-0 flex-1 items-start gap-3 p-4 text-left"
                                        disabled={busy} onClick={() => select(item)}>
                                    <Icon className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                                    <span className="grid min-w-0 gap-1">
                                        <span className={item.read ? "" : "font-semibold"}>{t(`notifications.${item.type}`)}</span>
                                        {item.subject && <span className="truncate" title={item.subject}>{item.subject}</span>}
                                        <time className="text-muted-foreground" dateTime={item.createdAt}>
                                            {dateFormat.format(new Date(item.createdAt))}
                                        </time>
                                    </span>
                                </button>
                                {!item.read && (
                                    <Button size="icon" variant="ghost" disabled={busy} onClick={() => read(item.id)}
                                            className="mr-3 rounded-full bg-white text-emerald-800"
                                            title={t("notifications.markRead")} aria-label={t("notifications.markRead")}>
                                        <Check />
                                    </Button>
                                )}
                            </div>
                        );
                    })}
                    {loading && <p className="p-4 text-center" role="status">{t("notifications.loading")}</p>}
                    {!loading && hasMore && (
                        <Button variant="ghost" className="h-10 w-full" disabled={saving}
                                onClick={() => load(items.at(-1)?.id)}>{t("notifications.more")}</Button>
                    )}
                </div>
            </PopoverContent>
        </Popover>
    );
}
