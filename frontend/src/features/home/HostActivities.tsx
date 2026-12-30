import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { useProfileLabels } from "@/features/profile/profileLabels";

export interface HostActivity {
    id?: number;
    title: string;
    description?: string | null;
    category?: string | null;
}

const COMPACT_LIMIT = 3;

export function HostActivitiesSummary({ activities }: { activities?: HostActivity[] }) {
    const { t } = useTranslation();
    const { activityCategoryLabel } = useProfileLabels();
    const list = activities ?? [];
    const visible = list.slice(0, COMPACT_LIMIT);
    const hidden = list.length - visible.length;

    return (
        <section aria-label={t("homes.hostActivities.title")} className="host-activities-summary flex flex-col gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                {t("homes.hostActivities.title")}
            </h3>
            {visible.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                    {visible.map((activity, idx) => (
                        <li
                            key={activity.id ?? idx}
                            title={activity.category ? activityCategoryLabel(activity.category) : undefined}
                            className="max-w-full truncate rounded-full border bg-primary/5 px-2.5 py-1 text-xs font-medium text-foreground"
                        >
                            {activity.title}
                        </li>
                    ))}
                    {hidden > 0 && (
                        <li className="rounded-full px-2 py-1 text-xs font-medium text-muted-foreground">
                            {t("homes.moreCount", { count: hidden })}
                        </li>
                    )}
                </ul>
            ) : (
                <p className="text-xs text-muted-foreground">{t("homes.hostActivities.empty")}</p>
            )}
        </section>
    );
}

export function HostActivitiesList({ activities }: { activities?: HostActivity[] }) {
    const { t } = useTranslation();
    const { activityCategoryLabel } = useProfileLabels();
    const list = activities ?? [];

    return (
        <section className="host-activities-list space-y-4">
            <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight">{t("homes.hostActivities.title")}</h2>
                <p className="text-sm text-muted-foreground">{t("homes.hostActivities.subtitle")}</p>
            </div>
            {list.length > 0 ? (
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {list.map((activity, idx) => (
                        <li
                            key={activity.id ?? idx}
                            className="flex flex-col gap-1.5 rounded-xl border bg-card p-3.5 shadow-2xs"
                        >
                            <div className="flex items-start gap-2">
                                <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                                <span className="break-words text-sm font-semibold">{activity.title}</span>
                            </div>
                            {activity.category && (
                                <span className="w-fit rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                    {activityCategoryLabel(activity.category)}
                                </span>
                            )}
                            {activity.description && (
                                <p className="whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">
                                    {activity.description}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="text-sm text-muted-foreground">{t("homes.hostActivities.empty")}</p>
            )}
        </section>
    );
}
