import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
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
import type { NotificationItem } from "@/features/notifications/notificationsApi";
import DashboardSidebar, {
    type DashboardView,
} from "@/components/layout/DashboardSidebar";
import { isUserAuthenticated, clearStoredAuth } from "@/lib/auth";
import TermsAndConditionsPage from "@/features/terms/TermsAndConditionsPage";
import "./App.css";

type AppView = "home" | "login" | "register" | "email-verification" | Exclude<DashboardView, "help">;

function App() {
    const { t } = useTranslation();
    const location = useLocation();
    const navigate = useNavigate();
    const searchParams = new URLSearchParams(location.search);
    const hasVerificationToken = searchParams.has("token");
    const isPublicHelp = !hasVerificationToken && searchParams.get("view") === "help";
    const [selectedLikedHomeId, setSelectedLikedHomeId] = useState<number | null>(null);
    const [selectedMatchHomeId, setSelectedMatchHomeId] = useState<number | null>(null);
    const [initialConversationId, setInitialConversationId] = useState<number | null>(null);
    const [initialRequest, setInitialRequest] = useState<{ id: number; direction: "sent" | "received" } | null>(null);
    const [notificationVisit, setNotificationVisit] = useState(0);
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

    // Stable across renders: pages list `onLogout` in their data-loading effects, so a new
    // function on every App render (e.g. after a language switch) would reload their data
    // and overwrite unsaved changes.
    const handleLogout = useCallback(() => {
        clearStoredAuth();
        sessionStorage.removeItem("currentView");
        setShowDashboardHelp(false);
        setInitialConversationId(null);
        setInitialRequest(null);
        setCurrentView("home");
    }, []);

    // Keep this route after all hooks so hook order stays consistent.
    if (location.pathname === "/terms") {
        return <TermsAndConditionsPage onNavigateBack={() => navigate("/")} />;
    }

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
        setInitialRequest(null);
        setSelectedLikedHomeId(null);
        setSelectedMatchHomeId(null);
        setCurrentView(view);
    };

    const handleOpenConversation = (conversationId: number) => {
        navigateToProtectedPage("messages");
        setInitialConversationId(conversationId);
    };

    const handleNotification = ({ type, targetId }: NotificationItem) => {
        setNotificationVisit(value => value + 1);
        switch (type) {
            case "MESSAGE_RECEIVED":
                handleOpenConversation(targetId);
                break;
            case "HOME_LIKED":
                navigateToProtectedPage("my-home");
                break;
            case "MUTUAL_MATCH":
                navigateToProtectedPage("matches");
                setSelectedMatchHomeId(targetId);
                break;
            case "SWAP_RECEIVED":
            case "SWAP_ACCEPTED":
            case "SWAP_REJECTED":
                navigateToProtectedPage("swap-requests");
                setInitialRequest({ id: targetId, direction: type === "SWAP_RECEIVED" ? "received" : "sent" });
                break;
        }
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
        dashboard: t("nav.dashboard"),
        explore: t("nav.explore"),
        matches: t("nav.matches"),
        "swap-requests": t("nav.swapRequests"),
        messages: t("nav.messages"),
        "my-home": t("nav.myHome"),
        "liked-homes": t("nav.likedHomes"),
    };

    return (
        <div className="lifeswap-app-shell flex min-h-screen bg-background">
            <DashboardSidebar
                onNotification={handleNotification}
                currentView={showDashboardHelp ? "help" : currentView}
                onNavigate={navigateToProtectedPage}
                onLogout={handleLogout}
            />

            <div className="lifeswap-app-content min-w-0 flex-1">
                {showDashboardHelp ? (
                    <div className="pt-8 md:pt-0">
                        <HelpFaqPage backLabel={t("common.back")} onNavigateBack={() => setShowDashboardHelp(false)} />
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
                            backLabel={t("nav.backToMatches")}
                            onBack={() => setSelectedMatchHomeId(null)}
                            onLogout={handleLogout}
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
                    <ExploreHomesPage
                        onLogout={handleLogout}
                        onOpenConversation={handleOpenConversation}
                    />
                ) : currentView === "messages" ? (
                    <MessagesPage key={notificationVisit} initialConversationId={initialConversationId} />
                ) : currentView === "swap-requests" ? (
                    <SwapRequestsPage
                        key={notificationVisit}
                        initialRequest={initialRequest}
                        onExplore={() => navigateToProtectedPage("explore")}
                        onLogout={handleLogout}
                    />
                ) : currentView === "liked-homes" ? (
                    selectedLikedHomeId !== null ? (
                        <HomeDetailsPage
                            homeId={selectedLikedHomeId}
                            isOwner={false}
                            onBack={() => setSelectedLikedHomeId(null)}
                            onLogout={handleLogout}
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
                            {t("common.comingSoon")}
                        </p>
                    </main>
                )}
            </div>
        </div>
    );
}

export default App;
