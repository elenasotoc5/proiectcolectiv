import {
    ArrowRight,
    ArrowLeftRight,
    BriefcaseBusiness,
    Compass,
    House,
    Leaf,
    ShieldCheck,
    UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import "./HomePage.css";
import terraceImage from '../../assets/terasa.jpg';
import aboutImage from '../../assets/cabana.jpg';

interface HomePageProps {
    isLoggedIn?: boolean;
    onGetStartedClick?: () => void;
    onSignInClick?: () => void;
    onProfileClick?: () => void;
    onLogout?: () => void;
}

const benefits = [
    {
        icon: House,
        key: "swap",
    },
    {
        icon: Leaf,
        key: "local",
    },
    {
        icon: UsersRound,
        key: "community",
    },
] as const;

const steps = [
    {
        number: "01",
        icon: House,
        key: "profile",
    },
    {
        number: "02",
        icon: ArrowLeftRight,
        key: "match",
    },
    {
        number: "03",
        icon: BriefcaseBusiness,
        key: "swap",
    },
] as const;

export default function HomePage({
                                     isLoggedIn = false,
                                     onGetStartedClick,
                                     onSignInClick,
                                     onProfileClick,
                                     onLogout,
                                 }: HomePageProps) {
    const { t } = useTranslation();
    const scrollToHowItWorks = () => {
        document.getElementById("how-it-works")?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    return (
        <main className="lifeswap-landing">
            <header className="landing-header">
                <a className="landing-brand" href="#home" aria-label={t("landing.homeLinkLabel")}>
                    <House aria-hidden="true" />
                    <span>LifeSwap</span>
                </a>

                <nav className="landing-nav" aria-label={t("landing.mainNavigation")}>
                    <a href="#home">{t("landing.nav.home")}</a>
                    <a href="#how-it-works">{t("landing.nav.howItWorks")}</a>
                    <a href="#benefits">{t("landing.nav.benefits")}</a>
                    <a href="#about">{t("landing.nav.about")}</a>
                </nav>

                <div className="landing-auth-actions">
                    <LanguageSwitcher compact />
                    {isLoggedIn ? (
                        <>
                            <Button variant="outline" onClick={onProfileClick}>{t("nav.profile")}</Button>
                            <Button onClick={onLogout}>{t("common.logout")}</Button>
                        </>
                    ) : (
                        <>
                            <Button className="landing-sign-in" variant="outline" onClick={onSignInClick}>
                                {t("landing.signIn")}
                            </Button>
                            <Button onClick={onGetStartedClick}>{t("landing.register")}</Button>
                        </>
                    )}
                </div>
            </header>

            <section
                className="landing-hero"
                id="home"
                style={{
                    backgroundImage: `url("${terraceImage}")`,
                }}
            >
                <div className="landing-hero-overlay" />
                <div className="landing-hero-content">
                    <span className="landing-eyebrow">
                        <House size={16} aria-hidden="true" />
                        {t("landing.hero.eyebrow")}
                    </span>
                    <h1>
                        {t("landing.hero.titleLine1")}
                        <span>{t("landing.hero.titleLine2")}</span>
                    </h1>
                    <p>
                        {t("landing.hero.description")}
                    </p>
                    <div className="landing-hero-actions">
                        <Button className="landing-primary-cta" onClick={onGetStartedClick}>
                            {t("landing.hero.getStarted")} <ArrowRight size={18} aria-hidden="true" />
                        </Button>
                        <Button className="landing-secondary-cta" variant="outline" onClick={scrollToHowItWorks}>
                            <Compass size={17} aria-hidden="true" />
                            {t("landing.hero.seeHowItWorks")}
                        </Button>
                    </div>
                </div>
                <div className="landing-hero-caption">
                    <ShieldCheck size={17} aria-hidden="true" />
                    <span>{t("landing.hero.caption")}</span>
                </div>
            </section>

            <section className="landing-benefits" id="benefits" aria-label={t("landing.benefitsLabel")}>
                {benefits.map(({ icon: Icon, key }) => (
                    <article className="landing-benefit" key={key}>
                        <div className="landing-icon-tile">
                            <Icon size={27} aria-hidden="true" />
                        </div>
                        <div>
                            <h2>{t(`landing.benefits.${key}.title`)}</h2>
                            <p>{t(`landing.benefits.${key}.description`)}</p>
                        </div>
                    </article>
                ))}
            </section>

            <section className="landing-how" id="how-it-works">
                <div className="landing-section-heading">
                    <span className="landing-section-kicker">{t("landing.how.kicker")}</span>
                    <h2>{t("landing.how.titleBefore")} <span>LifeSwap</span> {t("landing.how.titleAfter")}</h2>
                    <p>{t("landing.how.description")}</p>
                </div>

                <div className="landing-steps">
                    {steps.map(({ number, icon: Icon, key }) => (
                        <article className="landing-step" key={number}>
                            <div className="landing-step-icon">
                                <span className="landing-step-number">{number}</span>
                                <Icon size={31} aria-hidden="true" />
                            </div>
                            <h3>{t(`landing.how.steps.${key}.title`)}</h3>
                            <p>{t(`landing.how.steps.${key}.description`)}</p>
                        </article>
                    ))}
                </div>
                <div className="mt-8 text-center">
                    <Button asChild className="min-h-11 rounded-full px-5 text-sm">
                        <Link to="?view=help" state={{ fromHome: true }}>
                            {t("landing.how.learnMore")} <ArrowRight size={18} aria-hidden="true" />
                        </Link>
                    </Button>
                </div>
            </section>

            <section className="landing-about" id="about">
                <div className="landing-about-copy">
                    <span className="landing-section-kicker">{t("landing.about.kicker")}</span>
                    <h2>{t("landing.about.titleLine1")} <span>{t("landing.about.titleLine2")}</span></h2>
                    <p>
                        {t("landing.about.description")}
                    </p>
                    <Button onClick={onGetStartedClick}>
                        {t("landing.about.join")} <ArrowRight size={18} aria-hidden="true" />
                    </Button>
                </div>
                <div
                    className="landing-about-image"
                    role="img"
                    aria-label={t("landing.about.imageAlt")}
                    style={{ backgroundImage: `url(${aboutImage})` }}
                />
            </section>

            <footer className="landing-footer">
                <a className="landing-brand" href="#home">
                    <House aria-hidden="true" />
                    <span>LifeSwap</span>
                </a>
                <p>{t("landing.footer")}</p>
                <Link to="/terms" className="landing-footer-terms">
                    {t("terms.link")}
                </Link>
            </footer>
        </main>
    );
}
