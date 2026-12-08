import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import HomePage from "@/features/homepage/HomePage";
import HelpFaqPage from "@/features/help/HelpFaqPage";
import RegisterPage from "@/features/auth/RegisterPage";
import LoginPage from "@/features/auth/LoginPage";
import EmailVerificationPage from "@/features/auth/EmailVerificationPage";
import ProfilePage from "@/features/profile/ProfilePage";
import AddHomePage from "@/features/home/AddHomePage";
import MatchesPage from "@/features/matches/MatchesPage";
import DashboardPage from "@/features/dashboard/DashboardPage";
import ExploreHomesPage from "@/features/home/ExploreHomesPage";
import LikedHomesPage from "@/features/home/LikedHomesPage";
import HomeDetailsPage from "@/features/home/HomeDetailsPage";
import SwapRequestsPage from "@/features/swap-requests/SwapRequestsPage";
import MessagesPage from "@/features/chat/MessagesPage";
import DashboardSidebar, {
    type DashboardView,
} from "@/components/layout/DashboardSidebar";
import { isUserAuthenticated, clearStoredAuth } from "@/lib/auth";
import TermsAndConditionsPage from "@/features/terms/TermsAndConditionsPage";
import "./App.css";

type AppView = "home" | "login" | "register" | "email-verification" | Exclude<DashboardView, "help">;

function App() {
    const location = useLocation();
    const navigate = useNavigate();
    const searchParams = new URLSearchParams(location.search);
    const hasVerificationToken = searchParams.has("token");
    const isPublicHelp = !hasVerificationToken && searchParams.get("view") === "help";
    const [selectedLikedHomeId, setSelectedLikedHomeId] = useState<number | null>(null);
    const [selectedMatchHomeId, setSelectedMatchHomeId] = useState<number | null>(null);
    const [initialConversationId, setInitialConversationId] = useState<number | null>(null);
    const [verificationEmail, setVerificationEmail] = useState("");
    const [showDashboardHelp, setShowDashboardHelp] = useState(false);
    const [currentView, setCurrentView] = useState<AppView>(() => {
        if (hasVerificationToken) {
            return "email-verification";
        }

        if (!isUserAuthenticated()) {
            return "home";
        }

        const savedView = sessionStorage.getItem("currentView");

        const validViews: AppView[] = [
            "home",
            "email-verification",
            "dashboard",
            "explore",
            "liked-homes",
            "matches",
            "swap-requests",
            "messages",
            "my-home",
            "profile",
        ];

        if (savedView && validViews.includes(savedView as AppView)) {
            return savedView as AppView;
        }

        return "dashboard";
    });

    useEffect(() => {
        if (!isPublicHelp) {
            sessionStorage.setItem("currentView", currentView);
        }
    }, [currentView, isPublicHelp]);

    // Keep this route after hooks so hook order stays consistent.
    if (location.pathname === "/terms") {
        return <TermsAndConditionsPage onNavigateBack={() => navigate("/")} />;
    }

    const handleLogout = () => {
        clearStoredAuth();
        sessionStorage.removeItem("currentView");
        setShowDashboardHelp(false);
        setInitialConversationId(null);
        setCurrentView("home");
    };

    const navigateToProtectedPage = (view: DashboardView) => {
        if (!isUserAuthenticated()) {
            setCurrentView("login");
            return;
        }

        if (view === "help") {
            setShowDashboardHelp(true);
            return;
        }

        setShowDashboardHelp(false);
        setInitialConversationId(null);
        setSelectedLikedHomeId(null);
        setSelectedMatchHomeId(null);
        setCurrentView(view);
    };

    const handleOpenConversation = (conversationId: number) => {
        navigateToProtectedPage("messages");
        setInitialConversationId(conversationId);
    };

    if (isPublicHelp) {
        return (
            <HelpFaqPage onNavigateBack={() => {
                setCurrentView("home");
                if (location.state?.fromHome === true) {
                    navigate(-1);
                } else {
                    searchParams.delete("view");
                    navigate({ pathname: location.pathname, search: searchParams.toString() }, { replace: true });
                }
            }} />
        );
    }

    if (currentView === "register") {
        return (
            <RegisterPage
                onNavigateBack={() => setCurrentView("home")}
                onNavigateToLogin={() => setCurrentView("login")}
                onNavigateToProfile={() => navigateToProtectedPage("profile")}
                onRegisterSuccess={() => setCurrentView("login")}
            />
        );
    }

    if (currentView === "login") {
        return (
            <LoginPage
                onNavigateBack={() => setCurrentView("home")}
                onNavigateToRegister={() => setCurrentView("register")}
                onNavigateToEmailVerification={(email) => {
                    setVerificationEmail(email);
                    setCurrentView("email-verification");
                }}
                onLoginSuccess={() => navigateToProtectedPage("dashboard")}
            />
        );
    }

    if (currentView === "email-verification") {
        return (
            <EmailVerificationPage
                onNavigateBack={() => setCurrentView("home")}
                onNavigateToLogin={() => setCurrentView("login")}
                initialEmail={verificationEmail}
            />
        );
    }

    if (currentView === "home") {
        return (
            <HomePage
                isLoggedIn={isUserAuthenticated()}
                onGetStartedClick={() => setCurrentView("register")}
                onSignInClick={() => setCurrentView("login")}
                onProfileClick={() => navigateToProtectedPage("profile")}
                onLogout={handleLogout}
            />
        );
    }

    if (!isUserAuthenticated()) {
        return (
            <LoginPage
                onNavigateBack={() => setCurrentView("home")}
                onNavigateToRegister={() => setCurrentView("register")}
                onNavigateToEmailVerification={(email) => {
                    setVerificationEmail(email);
                    setCurrentView("email-verification");
                }}
                onLoginSuccess={() => navigateToProtectedPage("dashboard")}
            />
        );
    }

    const pageTitles: Record<Exclude<DashboardView, "profile" | "help">, string> = {
        dashboard: "Dashboard",
        explore: "Explore Homes",
        matches: "My Matches",
        "swap-requests": "My Swap Requests",
        messages: "Messages",
        "my-home": "My Home",
        "liked-homes": "Liked Homes",
    };

    return (
        <div className="lifeswap-app-shell flex min-h-screen bg-background">
            <DashboardSidebar
                currentView={showDashboardHelp ? "help" : currentView}
                onNavigate={navigateToProtectedPage}
                onLogout={handleLogout}
            />

            <div className="lifeswap-app-content min-w-0 flex-1">
                {showDashboardHelp ? (
                    <div className="pt-8 md:pt-0">
                        <HelpFaqPage backLabel="Back" onNavigateBack={() => setShowDashboardHelp(false)} />
                    </div>
                ) : currentView === "profile" ? (
                    <ProfilePage
                        onLogout={handleLogout}
                        onNavigate={navigateToProtectedPage}
                    />
                ) : currentView === "my-home" ? (
                    <AddHomePage />
                ) : currentView === "matches" ? (
                    selectedMatchHomeId !== null ? (
                        <HomeDetailsPage
                            homeId={selectedMatchHomeId}
                            isOwner={false}
                            backLabel="Back to My Matches"
                            onBack={() => setSelectedMatchHomeId(null)}
                            onOpenConversation={handleOpenConversation}
                        />
                    ) : (
                        <MatchesPage
                            onNavigate={navigateToProtectedPage}
                            onViewHome={setSelectedMatchHomeId}
                            onLogout={handleLogout}
                        />
                    )
                ) : currentView === "dashboard" ? (
                    <DashboardPage
                        onNavigate={navigateToProtectedPage}
                        onLogout={handleLogout}
                    />
                ) : currentView === "explore" ? (
                    <ExploreHomesPage onOpenConversation={handleOpenConversation} />
                ) : currentView === "messages" ? (
                    <MessagesPage initialConversationId={initialConversationId} />
                ) : currentView === "swap-requests" ? (
                    <SwapRequestsPage
                        onExplore={() => navigateToProtectedPage("explore")}
                    />
                ) : currentView === "liked-homes" ? (
                    selectedLikedHomeId !== null ? (
                        <HomeDetailsPage
                            homeId={selectedLikedHomeId}
                            isOwner={false}
                            onBack={() => setSelectedLikedHomeId(null)}
                            onOpenConversation={handleOpenConversation}
                        />
                    ) : (
                        <LikedHomesPage
                            onExplore={() => navigateToProtectedPage("explore")}
                            onViewHome={setSelectedLikedHomeId}
                        />
                    )
                ) : (
                    <main className="px-6 py-20 md:p-8">
                        <h1 className="text-3xl font-bold">
                            {pageTitles[currentView]}
                        </h1>
                        <p className="mt-3 text-muted-foreground">
                            This section is coming soon.
                        </p>
                    </main>
                )}
            </div>
        </div>
    );
}

export default App;
