import { useEffect, useRef } from "react";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

const faqCategories = [
    {
        id: "getting-started",
        key: "gettingStarted",
        questions: ["help.categories.gettingStarted.howItWorks", "help.categories.gettingStarted.howToStart"],
    },
    {
        id: "home-listings",
        key: "homeListings",
        questions: ["help.categories.homeListings.addOrUpdate", "help.categories.homeListings.availability"],
    },
    {
        id: "matching-preferences",
        key: "matchingPreferences",
        questions: ["help.categories.matchingPreferences.whatIsMatch", "help.categories.matchingPreferences.changeDestinations"],
    },
    {
        id: "swap-requests",
        key: "swapRequests",
        questions: ["help.categories.swapRequests.send", "help.categories.swapRequests.respond", "help.categories.swapRequests.complete"],
    },
    {
        id: "account-management",
        key: "accountManagement",
        questions: ["help.categories.accountManagement.updateProfile", "help.categories.accountManagement.newVerification"],
    },
] as const;

interface HelpFaqPageProps {
    backLabel?: string;
    onNavigateBack: () => void;
}

export default function HelpFaqPage({ backLabel, onNavigateBack }: HelpFaqPageProps) {
    const { t } = useTranslation();
    const headingRef = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        headingRef.current?.focus();
    }, []);

    return (
        <main className="min-h-screen bg-background px-6 py-8 text-foreground sm:py-12">
            <div className="mx-auto max-w-3xl">
                <div className="flex items-center justify-between gap-3">
                    <Button type="button" variant="outline" className="min-h-10 rounded-full px-4 text-sm" onClick={onNavigateBack}>
                        <ArrowLeft aria-hidden="true" />
                        {backLabel ?? t("help.backToHome")}
                    </Button>
                    <LanguageSwitcher />
                </div>

                <header className="mt-6 rounded-2xl bg-primary/10 px-6 py-8 sm:px-8">
                    <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold tracking-tight outline-none sm:text-4xl">
                        {t("help.title")}
                    </h1>
                    <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                        {t("help.subtitle")}
                    </p>
                </header>

                <div className="mt-8 space-y-8">
                    {faqCategories.map(({ id, key: categoryKey, questions }) => (
                        <section key={id} aria-labelledby={id}>
                            <h2 id={id} className="mb-3 text-xl font-semibold tracking-tight">{t(`help.categories.${categoryKey}.title`)}</h2>
                            <div className="divide-y rounded-xl border bg-card text-card-foreground">
                                {questions.map((questionKey) => (
                                    <Collapsible key={questionKey}>
                                        <h3>
                                            <CollapsibleTrigger
                                                type="button"
                                                className="group flex min-h-12 w-full items-center justify-between gap-4 rounded-lg px-4 py-3 text-left text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5 sm:text-base"
                                            >
                                                {t(`${questionKey}.q`)}
                                                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                                            </CollapsibleTrigger>
                                        </h3>
                                        <CollapsibleContent>
                                            <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground sm:px-5">{t(`${questionKey}.a`)}</p>
                                        </CollapsibleContent>
                                    </Collapsible>
                                ))}
                            </div>
                        </section>
                    ))}
                </div>
            </div>
        </main>
    );
}
