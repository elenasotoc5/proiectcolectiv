import { ArrowLeft, House } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface TermsAndConditionsPageProps {
    onNavigateBack: () => void;
}

const TERMS_VERSION = "1.0";

const SECTION_IDS = [
    "about",
    "account",
    "arranging",
    "responsibilities",
    "caring",
    "changes",
    "platform",
    "updates",
] as const;

export default function TermsAndConditionsPage({
    onNavigateBack,
}: TermsAndConditionsPageProps) {
    const { t } = useTranslation();
    return (
        <main className="min-h-screen bg-background text-foreground">
            <header className="border-b border-border">
                <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-5">
                    <Link to="/" className="flex items-center gap-2">
                        <House className="size-6 text-primary" />
                        <span className="text-xl font-bold">LifeSwap</span>
                    </Link>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onNavigateBack}
                        className="gap-2"
                    >
                        <ArrowLeft className="size-4" /> {t("terms.back")}
                    </Button>
                </div>
            </header>

            <article className="mx-auto max-w-4xl px-6 py-12">
                <div className="mb-8">
                    <p className="text-sm font-medium text-primary">{t("terms.version", { version: TERMS_VERSION })}</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
                        {t("terms.title")}
                    </h1>
                    <p className="mt-3 max-w-2xl text-muted-foreground">
                        {t("terms.intro")}
                    </p>
                </div>

                <Card>
                    <CardContent className="space-y-8 p-6 md:p-8">
                        {SECTION_IDS.map((id) => (
                            <section key={id} className="space-y-3">
                                <h2 className="text-lg font-semibold">{t(`terms.sections.${id}.title`)}</h2>
                                {t(`terms.sections.${id}.body`).split("\n\n").map((paragraph) => (
                                    <p
                                        key={paragraph}
                                        className="leading-7 text-muted-foreground"
                                    >
                                        {paragraph}
                                    </p>
                                ))}
                            </section>
                        ))}
                    </CardContent>
                </Card>

                <div className="mt-8">
                    <Button onClick={onNavigateBack}>{t("terms.backToApp")}</Button>
                </div>
            </article>
        </main>
    );
}
