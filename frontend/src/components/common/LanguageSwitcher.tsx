import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from "@/i18n";
import { cn } from "@/lib/utils";

interface LanguageSwitcherProps {
    className?: string;
    compact?: boolean;
    tone?: "default" | "inverted";
}

export default function LanguageSwitcher({
    className,
    compact = false,
    tone = "default",
}: LanguageSwitcherProps) {
    const { t, i18n } = useTranslation();
    const current = (i18n.resolvedLanguage ?? "en") as SupportedLanguage;

    return (
        <div
            role="group"
            aria-label={t("common.language.label")}
            className={cn(
                "inline-flex items-center gap-1 rounded-full border p-0.5 text-xs font-semibold",
                tone === "inverted"
                    ? "border-white/30 bg-white/10 text-white backdrop-blur"
                    : "border-border bg-background text-muted-foreground",
                className,
            )}
        >
            {!compact && <Languages className="ml-1.5 size-3.5 shrink-0" aria-hidden="true" />}
            {SUPPORTED_LANGUAGES.map((lng) => {
                const isActive = current === lng;
                return (
                    <button
                        key={lng}
                        type="button"
                        lang={lng}
                        onClick={() => void i18n.changeLanguage(lng)}
                        aria-pressed={isActive}
                        title={t(`common.language.names.${lng}`)}
                        className={cn(
                            "rounded-full px-2 py-1 uppercase transition-colors",
                            isActive
                                ? tone === "inverted"
                                    ? "bg-white text-emerald-900"
                                    : "bg-primary text-primary-foreground"
                                : tone === "inverted"
                                    ? "hover:bg-white/20"
                                    : "hover:bg-muted hover:text-foreground",
                        )}
                    >
                        {lng}
                    </button>
                );
            })}
        </div>
    );
}
