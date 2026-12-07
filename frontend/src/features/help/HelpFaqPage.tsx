import { useEffect, useRef } from "react";
import { ArrowLeft, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

const faqCategories = [
    {
        id: "getting-started",
        title: "Getting Started",
        questions: [
            {
                question: "How does a LifeSwap home exchange work?",
                answer: "You and another homeowner agree to stay in each other's homes during the same seven-day period. Once you find a home you want to visit, send its owner a swap request with your proposed dates.",
            },
            {
                question: "How do I get started?",
                answer: "Register, verify your email, and sign in. Add a listing and its available dates in My Home, then choose your preferred destinations in My Profile. You can browse listings in Explore Homes and see suggested exchanges in My Matches.",
            },
        ],
    },
    {
        id: "home-listings",
        title: "Home Listings",
        questions: [
            {
                question: "How do I add or update my listing?",
                answer: "Open My Home and select Add Home. Enter the location, description, housing type, and guest capacity, then save the listing. Use Edit Home on an existing listing to update its details and photos.",
            },
            {
                question: "How do I set the dates my home is available?",
                answer: "Open your listing in My Home and use its availability calendar to add date ranges. Keep those dates current so LifeSwap can suggest periods when both homes are available.",
            },
        ],
    },
    {
        id: "matching-preferences",
        title: "Matching & Preferences",
        questions: [
            {
                question: "What makes two homes a match?",
                answer: "My Matches looks for homes in your preferred counties whose owners also selected your home's county. Both homes need to be available for at least seven consecutive days during the same period.",
            },
            {
                question: "How do I change my preferred destinations?",
                answer: "In My Profile, open Preferred Swap Destinations. Select the counties you want to visit using the map or the checkboxes, then choose Save Changes.",
            },
        ],
    },
    {
        id: "swap-requests",
        title: "Swap Requests",
        questions: [
            {
                question: "How do I send a swap request?",
                answer: "Open the details of a home you want to visit and choose Request Swap. Select the home you're offering if prompted, pick a start date when both homes are available for the full seven days, then select Send request.",
            },
            {
                question: "How do I respond to or cancel a request?",
                answer: "Open My Swap Requests to see requests you've sent and received. Open a pending request you've received to accept or reject it. You can also cancel a request you've sent while it is still pending. Accepting a request reserves both homes for the agreed dates.",
            },
            {
                question: "How do we mark a swap as complete?",
                answer: "After the agreed end date, each participant can open the accepted request in My Swap Requests and select Confirm completion. The exchange is marked Completed once both participants confirm.",
            },
        ],
    },
    {
        id: "account-management",
        title: "Account Management",
        questions: [
            {
                question: "How do I update my profile?",
                answer: "Open My Profile to edit your personal details, bio, or interests. Save your changes when you're done.",
            },
            {
                question: "What if I need a new verification email?",
                answer: "On the sign-in page, choose Resend verification email. Enter the email address you registered with and follow the link in the new email.",
            },
        ],
    },
];

interface HelpFaqPageProps {
    backLabel?: string;
    onNavigateBack: () => void;
}

export default function HelpFaqPage({ backLabel = "Back to Home", onNavigateBack }: HelpFaqPageProps) {
    const headingRef = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        headingRef.current?.focus();
    }, []);

    return (
        <main className="min-h-screen bg-background px-6 py-8 text-foreground sm:py-12">
            <div className="mx-auto max-w-3xl">
                <Button type="button" variant="outline" className="min-h-10 rounded-full px-4 text-sm" onClick={onNavigateBack}>
                    <ArrowLeft aria-hidden="true" />
                    {backLabel}
                </Button>

                <header className="mt-6 rounded-2xl bg-primary/10 px-6 py-8 sm:px-8">
                    <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-bold tracking-tight outline-none sm:text-4xl">
                        Help &amp; FAQ
                    </h1>
                    <p className="mt-3 text-sm text-muted-foreground sm:text-base">
                        Find out how to list your home, find a match, and arrange a home exchange on LifeSwap.
                    </p>
                </header>

                <div className="mt-8 space-y-8">
                    {faqCategories.map(({ id, title, questions }) => (
                        <section key={id} aria-labelledby={id}>
                            <h2 id={id} className="mb-3 text-xl font-semibold tracking-tight">{title}</h2>
                            <div className="divide-y rounded-xl border bg-card text-card-foreground">
                                {questions.map(({ question, answer }) => (
                                    <Collapsible key={question}>
                                        <h3>
                                            <CollapsibleTrigger
                                                type="button"
                                                className="group flex min-h-12 w-full items-center justify-between gap-4 rounded-lg px-4 py-3 text-left text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:px-5 sm:text-base"
                                            >
                                                {question}
                                                <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                                            </CollapsibleTrigger>
                                        </h3>
                                        <CollapsibleContent>
                                            <p className="px-4 pb-4 text-sm leading-relaxed text-muted-foreground sm:px-5">{answer}</p>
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
