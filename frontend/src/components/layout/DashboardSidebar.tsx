
import { useState } from "react";
import {
    LayoutDashboard,
    Compass,
    Heart,
    HeartHandshake,
    House,
    UserRound,
    Menu,
    X,
    LogOut,
    PanelLeftClose,
    PanelLeftOpen,
    ArrowLeftRight,
    MessageCircle,
    CircleHelp,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import NotificationBell from "@/features/notifications/NotificationBell";
import type { NotificationItem } from "@/features/notifications/notificationsApi";
import { useNotifications } from "@/features/notifications/useNotifications";
import "./DashboardSidebar.css";

export type DashboardView =
    | "dashboard"
    | "explore"
    | "liked-homes"
    | "matches"
    | "swap-requests"
    | "messages"
    | "my-home"
    | "profile"
    | "help";

interface DashboardSidebarProps {
    currentView: DashboardView;
    onNavigate: (view: DashboardView) => void;
    onLogout: () => void;
    onNotification: (item: NotificationItem) => void;
}

const menuItems = [
    { labelKey: "nav.dashboard", view: "dashboard", icon: LayoutDashboard },
    { labelKey: "nav.explore", view: "explore", icon: Compass },
    { labelKey: "nav.likedHomes", view: "liked-homes", icon: Heart },
    { labelKey: "nav.matches", view: "matches", icon: HeartHandshake },
    { labelKey: "nav.swapRequests", view: "swap-requests", icon: ArrowLeftRight },
    { labelKey: "nav.messages", view: "messages", icon: MessageCircle },
    { labelKey: "nav.myHome", view: "my-home", icon: House },
    { labelKey: "nav.profile", view: "profile", icon: UserRound },
    { labelKey: "nav.help", view: "help", icon: CircleHelp },
] as const;

export default function DashboardSidebar({
                                             currentView,
                                             onNavigate,
                                             onNotification,
                                             onLogout,
                                         }: DashboardSidebarProps) {
    const { t } = useTranslation();
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const inbox = useNotifications();

    const selectNotification = (item: NotificationItem) => {
        setIsMobileOpen(false);
        onNotification(item);
    };

    const navigate = (view: DashboardView) => {
        onNavigate(view);
        setIsMobileOpen(false);
    };

    const renderSidebarContent = (collapsed: boolean) => (
        <>
            <div
                className={`lifeswap-sidebar-brand-row flex h-20 items-center border-b ${
                    collapsed
                        ? "justify-center px-2"
                        : "px-4"
                }`}
            >
                {!collapsed && (
                    <div className="lifeswap-sidebar-brand flex items-center gap-2.5">
                        <img
                            src="/life-swap.png"
                            alt={t("common.logoAlt")}
                            className="lifeswap-sidebar-brand-mark size-9 shrink-0"
                        />
                        <h2 className="text-xl font-bold tracking-tight">LifeSwap</h2>
                    </div>
                )}
                {collapsed && <img src="/life-swap.png" alt="LifeSwap" className="lifeswap-sidebar-brand-mark size-9" />}

                <NotificationBell inbox={inbox} onSelect={selectNotification} />
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsCollapsed(!isCollapsed)}
                    aria-label={
                        collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")
                    }
                    title={
                        collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")
                    }
                    className="shrink-0"
                >
                    {collapsed ? (
                        <PanelLeftOpen className="size-5" />
                    ) : (
                        <PanelLeftClose className="size-5" />
                    )}
                </Button>
            </div>

            <nav
                aria-label={t("nav.dashboardNavigation")}
                className={`lifeswap-sidebar-nav flex-1 space-y-1 overflow-y-auto ${
                    collapsed ? "p-2" : "p-4"
                }`}
            >
                {menuItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentView === item.view;
                    const label = t(item.labelKey);

                    return (
                        <Button
                            key={item.view}
                            variant={isActive ? "secondary" : "ghost"}
                            onClick={() => navigate(item.view)}
                            aria-current={
                                isActive ? "page" : undefined
                            }
                            aria-label={label}
                            title={collapsed ? label : undefined}
                            className={`lifeswap-nav-item w-full gap-3 ${
                                collapsed
                                    ? "justify-center px-0"
                                    : "justify-start"
                            } ${
                                isActive
                                    ? "is-active font-semibold text-primary"
                                    : ""
                            }`}
                        >
                            <Icon className="size-4 shrink-0" />
                            {!collapsed && label}
                        </Button>
                    );
                })}
            </nav>

            <div className={`lifeswap-sidebar-logout space-y-2 border-t ${collapsed ? "p-2" : "p-4"}`}>
                {!collapsed && <LanguageSwitcher className="w-full justify-center" />}
                <Button
                    variant="ghost"
                    onClick={onLogout}
                    aria-label={t("common.logout")}
                    title={collapsed ? t("common.logout") : undefined}
                    className={`w-full gap-3 ${
                        collapsed
                            ? "justify-center px-0"
                            : "justify-start"
                    }`}
                >
                    <LogOut className="size-4 shrink-0" />
                    {!collapsed && t("common.logout")}
                </Button>
            </div>
        </>
    );

    return (
        <>
            {/* Desktop sidebar */}
            <aside
                className={`lifeswap-sidebar hidden md:flex shrink-0 flex-col border-r bg-card sticky top-0 h-screen transition-[width] duration-300 ease-in-out ${
                    isCollapsed ? "w-16" : "w-64"
                }`}
            >
                {renderSidebarContent(isCollapsed)}
            </aside>

            {/* Mobile menu button */}
            <Button
                variant="outline"
                size="icon"
                className="fixed left-4 top-4 z-40 md:hidden"
                onClick={() => setIsMobileOpen(true)}
                aria-label={t("nav.openMenu")}
            >
                <Menu className="size-5" />
            </Button>

            {/* Mobile sidebar */}
            {isMobileOpen && (
                <div className="lifeswap-mobile-nav fixed inset-0 z-50 md:hidden">
                    <button
                        type="button"
                        aria-label={t("nav.closeMenu")}
                        className="absolute inset-0 bg-black/50"
                        onClick={() => setIsMobileOpen(false)}
                    />

                    <aside className="lifeswap-mobile-sidebar relative flex h-full w-64 max-w-[85vw] flex-col bg-card shadow-xl">
                        <div className="lifeswap-sidebar-brand-row flex h-20 items-center border-b px-4">
                            <div className="lifeswap-sidebar-brand flex items-center gap-2.5">
                                <img
                                    src="/life-swap.png"
                                    alt={t("common.logoAlt")}
                                    className="lifeswap-sidebar-brand-mark size-9 shrink-0"
                                />
                                <h2 className="text-xl font-bold tracking-tight">LifeSwap</h2>
                            </div>
                            <NotificationBell inbox={inbox} onSelect={selectNotification} />
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setIsMobileOpen(false)}
                                aria-label={t("nav.closeMenu")}
                            >
                                <X className="size-5" />
                            </Button>
                        </div>

                        <nav
                            aria-label={t("nav.mobileDashboardNavigation")}
                            className="flex-1 space-y-1 overflow-y-auto p-4"
                        >
                            {menuItems.map((item) => {
                                const Icon = item.icon;
                                const isActive = currentView === item.view;
                                const label = t(item.labelKey);

                                return (
                                    <Button
                                        key={item.view}
                                        variant={
                                            isActive ? "secondary" : "ghost"
                                        }
                                        onClick={() => navigate(item.view)}
                                        aria-current={
                                            isActive ? "page" : undefined
                                        }
                                        className={`lifeswap-nav-item w-full justify-start gap-3 ${isActive ? "is-active" : ""}`}
                                    >
                                        <Icon className="size-4" />
                                        {label}
                                    </Button>
                                );
                            })}
                        </nav>

                        <div className="space-y-2 border-t p-4">
                            <LanguageSwitcher className="w-full justify-center" />
                            <Button
                                variant="ghost"
                                onClick={onLogout}
                                className="w-full justify-start gap-3"
                            >
                                <LogOut className="size-4" />
                                {t("common.logout")}
                            </Button>
                        </div>
                    </aside>
                </div>
            )}
        </>
    );
}
