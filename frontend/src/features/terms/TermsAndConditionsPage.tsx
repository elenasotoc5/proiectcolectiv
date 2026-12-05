import { ArrowLeft, House } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface TermsAndConditionsPageProps {
    onNavigateBack: () => void;
}

const termsSections = [
    {
        title: "1. About LifeSwap",
        paragraphs: [
            "LifeSwap helps members discover and arrange home exchanges. The platform connects members; each exchange is arranged directly between the people involved.",
        ],
    },
    {
        title: "2. Your account",
        paragraphs: [
            "You must provide accurate account and listing information, keep your sign-in details secure, and promptly update information that changes. You are responsible for activity carried out through your account.",
        ],
    },
    {
        title: "3. Arranging an exchange",
        paragraphs: [
            "Before confirming an exchange, discuss dates, access, household arrangements, expectations, and any restrictions directly with the other member. Do not treat an exchange as confirmed until both members have clearly agreed to the details.",
            "Only offer a home you are authorized to make available. Do not misrepresent its condition, availability, facilities, or your authority to host.",
        ],
    },
    {
        title: "4. Member responsibilities",
        paragraphs: [
            "Treat other members respectfully, communicate clearly, and follow the arrangements you have agreed. Do not use LifeSwap for unlawful, fraudulent, discriminatory, or misleading activity, or to harass or endanger others.",
        ],
    },
    {
        title: "5. Caring for a home",
        paragraphs: [
            "Guests must use the home carefully, follow the host's reasonable house instructions, respect neighbors and shared spaces, and leave the property in a reasonably clean condition. Hosts should provide accurate instructions and make the agreed home available in the described condition.",
            "Tell the other member promptly about damage, safety issues, or other unexpected problems. Do not make unauthorized changes to the property or allow unagreed guests to stay.",
        ],
    },
    {
        title: "6. Changes and cancellations",
        paragraphs: [
            "If plans change, contact the other member as soon as possible. Any change or cancellation should be discussed and confirmed by both members. Make sure cancellation expectations are clear before an exchange is arranged.",
        ],
    },
    {
        title: "7. Using the platform",
        paragraphs: [
            "Use LifeSwap only for its intended home-exchange purpose. Do not attempt to disrupt, misuse, or gain unauthorized access to the platform, and do not post content or information you are not entitled to share.",
            "LifeSwap provides tools to help members connect but does not inspect every home or independently verify every member or listing. Members should ask questions and make their own informed arrangements.",
        ],
    },
    {
        title: "8. Updates to these terms",
        paragraphs: [
            "We may update these Terms and Conditions as the service changes. The version shown on this page identifies the terms presented when you register. If a future update requires renewed acceptance, we will ask you to review it.",
        ],
    },
];

export default function TermsAndConditionsPage({
    onNavigateBack,
}: TermsAndConditionsPageProps) {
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
                        <ArrowLeft className="size-4" /> Back
                    </Button>
                </div>
            </header>

            <article className="mx-auto max-w-4xl px-6 py-12">
                <div className="mb-8">
                    <p className="text-sm font-medium text-primary">Version 1.0</p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight md:text-4xl">
                        Terms and Conditions
                    </h1>
                    <p className="mt-3 max-w-2xl text-muted-foreground">
                        Please read these rules before arranging a home exchange through LifeSwap.
                    </p>
                </div>

                <Card>
                    <CardContent className="space-y-8 p-6 md:p-8">
                        {termsSections.map((section) => (
                            <section key={section.title} className="space-y-3">
                                <h2 className="text-lg font-semibold">{section.title}</h2>
                                {section.paragraphs.map((paragraph) => (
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
                    <Button onClick={onNavigateBack}>Back to LifeSwap</Button>
                </div>
            </article>
        </main>
    );
}
