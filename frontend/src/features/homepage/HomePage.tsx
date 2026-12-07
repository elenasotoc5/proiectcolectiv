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
import { Button } from "@/components/ui/button";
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
        title: "Swap, don't pay",
        description: "Stay in real homes through meaningful home exchanges.",
    },
    {
        icon: Leaf,
        title: "Live like a local",
        description: "Discover local routines and experience each city authentically.",
    },
    {
        icon: UsersRound,
        title: "A trusted community",
        description: "Connect with people who value thoughtful, respectful exchanges.",
    },
];

const steps = [
    {
        number: "01",
        icon: House,
        title: "Create your profile",
        description: "Add your home, share photos and tell the community what makes it special.",
    },
    {
        number: "02",
        icon: ArrowLeftRight,
        title: "Find a match",
        description: "Discover homes and connect with people in places you would love to visit.",
    },
    {
        number: "03",
        icon: BriefcaseBusiness,
        title: "Swap and experience",
        description: "Agree on an exchange and enjoy a new place as if you lived there.",
    },
];

export default function HomePage({
                                     isLoggedIn = false,
                                     onGetStartedClick,
                                     onSignInClick,
                                     onProfileClick,
                                     onLogout,
                                 }: HomePageProps) {
    const scrollToHowItWorks = () => {
        document.getElementById("how-it-works")?.scrollIntoView({
            behavior: "smooth",
            block: "start",
        });
    };

    return (
        <main className="lifeswap-landing">
            <header className="landing-header">
                <a className="landing-brand" href="#home" aria-label="LifeSwap home">
                    <House aria-hidden="true" />
                    <span>LifeSwap</span>
                </a>

                <nav className="landing-nav" aria-label="Main navigation">
                    <a href="#home">Home</a>
                    <a href="#how-it-works">How It Works</a>
                    <a href="#benefits">Benefits</a>
                    <a href="#about">About</a>
                </nav>

                <div className="landing-auth-actions">
                    {isLoggedIn ? (
                        <>
                            <Button variant="outline" onClick={onProfileClick}>My Profile</Button>
                            <Button onClick={onLogout}>Log Out</Button>
                        </>
                    ) : (
                        <>
                            <Button className="landing-sign-in" variant="outline" onClick={onSignInClick}>
                                Sign In
                            </Button>
                            <Button onClick={onGetStartedClick}>Register</Button>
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
                        Home exchange made simple
                    </span>
                    <h1>
                        Don't just visit.
                        <span>Live somewhere new.</span>
                    </h1>
                    <p>
                        Exchange homes, discover local routines, and experience everyday life
                        in a different city. Live like a local, not like a tourist.
                    </p>
                    <div className="landing-hero-actions">
                        <Button className="landing-primary-cta" onClick={onGetStartedClick}>
                            Get Started <ArrowRight size={18} aria-hidden="true" />
                        </Button>
                        <Button className="landing-secondary-cta" variant="outline" onClick={scrollToHowItWorks}>
                            <Compass size={17} aria-hidden="true" />
                            See How It Works
                        </Button>
                    </div>
                </div>
                <div className="landing-hero-caption">
                    <ShieldCheck size={17} aria-hidden="true" />
                    <span>Discover a more personal way to travel</span>
                </div>
            </section>

            <section className="landing-benefits" id="benefits" aria-label="LifeSwap benefits">
                {benefits.map(({ icon: Icon, title, description }) => (
                    <article className="landing-benefit" key={title}>
                        <div className="landing-icon-tile">
                            <Icon size={27} aria-hidden="true" />
                        </div>
                        <div>
                            <h2>{title}</h2>
                            <p>{description}</p>
                        </div>
                    </article>
                ))}
            </section>

            <section className="landing-how" id="how-it-works">
                <div className="landing-section-heading">
                    <span className="landing-section-kicker">A simple way to exchange</span>
                    <h2>How <span>LifeSwap</span> works</h2>
                    <p>A simple, safe and flexible way to experience somewhere new.</p>
                </div>

                <div className="landing-steps">
                    {steps.map(({ number, icon: Icon, title, description }) => (
                        <article className="landing-step" key={number}>
                            <div className="landing-step-icon">
                                <span className="landing-step-number">{number}</span>
                                <Icon size={31} aria-hidden="true" />
                            </div>
                            <h3>{title}</h3>
                            <p>{description}</p>
                        </article>
                    ))}
                </div>
                <div className="mt-8 text-center">
                    <Button asChild className="min-h-11 rounded-full px-5 text-sm">
                        <Link to="?view=help" state={{ fromHome: true }}>
                            Learn More <ArrowRight size={18} aria-hidden="true" />
                        </Link>
                    </Button>
                </div>
            </section>

            <section className="landing-about" id="about">
                <div className="landing-about-copy">
                    <span className="landing-section-kicker">More than a place to stay</span>
                    <h2>Travel differently. <span>Feel at home.</span></h2>
                    <p>
                        LifeSwap brings people together through their homes. Trade the usual
                        tourist experience for a chance to discover a destination through the
                        eyes of someone who calls it home.
                    </p>
                    <Button onClick={onGetStartedClick}>
                        Join the community <ArrowRight size={18} aria-hidden="true" />
                    </Button>
                </div>
                <div
                    className="landing-about-image"
                    role="img"
                    aria-label="Beautiful alpine cabin by a mountain lake"
                    style={{ backgroundImage: `url(${aboutImage})` }}
                />
            </section>

            <footer className="landing-footer">
                <a className="landing-brand" href="#home">
                    <House aria-hidden="true" />
                    <span>LifeSwap</span>
                </a>
                <p>Discover the feeling of belonging, wherever you go.</p>
                <Link to="/terms" className="hover:text-emerald-800 hover:underline">
                    Terms and Conditions
                </Link>
            </footer>
        </main>
    );
}
