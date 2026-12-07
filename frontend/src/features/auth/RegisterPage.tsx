import { useState } from "react";
import {
    House,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    AlertCircle,
    Loader2,
    Eye,
    EyeOff,
    ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Link } from "react-router-dom";
import terraceImage from "../../assets/terasa.jpg";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

interface RegisterPageProps {
    onNavigateBack: () => void;
    onNavigateToLogin?: () => void;
    onNavigateToProfile?: () => void;
    onRegisterSuccess?: () => void;
}

export default function RegisterPage({
                                         onNavigateBack,
                                         onNavigateToLogin,
                                         onNavigateToProfile,
                                         onRegisterSuccess,
                                     }: RegisterPageProps) {
    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        confirmPassword: "",
        termsAccepted: false,
    });
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
        setErrorMessage("");
        setSuccessMessage("");
    };

    const validateForm = (): boolean => {
        if (
            !formData.firstName.trim() ||
            !formData.lastName.trim() ||
            !formData.email.trim() ||
            !formData.password ||
            !formData.confirmPassword
        ) {
            setErrorMessage("All fields are required.");
            return false;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email.trim())) {
            setErrorMessage("Please enter a valid email address.");
            return false;
        }

        if (formData.password !== formData.confirmPassword) {
            setErrorMessage("Passwords do not match.");
            return false;
        }

        if (!formData.termsAccepted) {
            setErrorMessage("You must accept the Terms and Conditions to register.");
            return false;
        }

        return true;
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setErrorMessage("");
        setSuccessMessage("");

        if (!validateForm()) return;

        setIsLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/v1/auth/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    firstName: formData.firstName.trim(),
                    lastName: formData.lastName.trim(),
                    email: formData.email.trim(),
                    password: formData.password,
                    termsAccepted: formData.termsAccepted,
                }),
            });

            const data = await response.json().catch(() => null);

            if (!response.ok) {
                const apiError =
                    data?.message ||
                    data?.error ||
                    "Registration failed. Please check your details.";
                setErrorMessage(apiError);
                return;
            }

            if (data?.id) {
                onRegisterSuccess?.();
            }

            setSuccessMessage("Account created successfully! You can now log in.");
            setFormData({
                firstName: "",
                lastName: "",
                email: "",
                password: "",
                confirmPassword: "",
                termsAccepted: false,
            });
        } catch (err) {
            console.error("Registration request error:", err);
            setErrorMessage("Something went wrong. Please try again later.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-[#f5f7f2] text-slate-900 lg:grid lg:grid-cols-[0.95fr_1.05fr]">
            <section className="relative min-h-[300px] overflow-hidden bg-emerald-950 sm:min-h-[340px] lg:min-h-screen">
                <img
                    src={terraceImage}
                    alt="A welcoming place to stay surrounded by nature"
                    className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-950/80 via-emerald-950/35 to-slate-950/55" />
                <div className="relative z-10 flex min-h-[300px] flex-col justify-between p-6 sm:min-h-[340px] sm:p-10 lg:min-h-screen lg:p-12 xl:p-16">
                    <button
                        type="button"
                        onClick={onNavigateBack}
                        className="flex w-fit items-center gap-3 text-white"
                        aria-label="Back to LifeSwap home"
                    >
                        <span className="flex size-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
                            <House className="size-6" />
                        </span>
                        <span className="text-2xl font-bold tracking-tight">LifeSwap</span>
                    </button>

                    <div className="max-w-xl py-6 text-white sm:py-8 lg:pb-8">
                        <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur">
                            <ShieldCheck className="size-4" />
                            Join a community that feels like home
                        </span>
                        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl xl:text-6xl">
                            Your next journey
                            <span className="block text-emerald-200">starts with a welcome.</span>
                        </h1>
                        <p className="mt-3 max-w-lg text-sm leading-6 text-white/80 sm:mt-4 sm:text-base sm:leading-7 xl:mt-6 xl:text-lg">
                            Create your account, meet thoughtful hosts and discover a
                            different way to experience the world.
                        </p>
                    </div>

                    <p className="text-xs text-white/65 sm:text-sm">
                        Make room for new places, people and experiences.
                    </p>
                </div>
            </section>

            <section className="flex min-h-[60vh] flex-col lg:min-h-screen">
                <header className="flex items-center justify-between px-6 py-4 sm:px-10 sm:py-5 lg:justify-end lg:px-12">
                    <button
                        type="button"
                        onClick={onNavigateBack}
                        className="hidden"
                    >
                        <House className="size-6" />
                        LifeSwap
                    </button>
                    <Button variant="ghost" size="sm" onClick={onNavigateBack} className="gap-2 text-slate-600 hover:text-emerald-800">
                        <ArrowLeft className="size-4" />
                        Back to home
                    </Button>
                </header>

                <div className="flex flex-1 items-center justify-center px-6 pb-10 pt-2 sm:px-10">
                    <div className="w-full max-w-lg">
                        <div className="mb-7">
                            <span className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
                                Become a member
                            </span>
                            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                                Create your account
                            </h2>
                            <p className="mt-3 leading-6 text-slate-500">
                                Join LifeSwap and start discovering places that feel like home.
                            </p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {errorMessage && (
                                <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
                                    <AlertCircle className="mt-0.5 size-4 shrink-0" />
                                    <span>{errorMessage}</span>
                                </div>
                            )}
                            {successMessage && (
                                <div role="status" className="space-y-3">
                                    <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-700">
                                        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                                        <span>{successMessage}</span>
                                    </div>
                                    {onNavigateToProfile && (
                                        <Button
                                            type="button"
                                            className="h-11 w-full rounded-xl bg-emerald-800 font-semibold hover:bg-emerald-900"
                                            onClick={onNavigateToProfile}
                                        >
                                            Set Up Your Profile
                                            <ArrowRight className="ml-2 size-4" />
                                        </Button>
                                    )}
                                </div>
                            )}

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="firstName" className="text-sm font-semibold text-slate-700">First name</Label>
                                    <Input
                                        id="firstName"
                                        name="firstName"
                                        type="text"
                                        placeholder="Jane"
                                        value={formData.firstName}
                                        onChange={handleChange}
                                        disabled={isLoading}
                                        autoComplete="given-name"
                                        required
                                        className="h-12 rounded-xl border-slate-200 bg-white px-4 shadow-sm focus-visible:ring-emerald-700"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="lastName" className="text-sm font-semibold text-slate-700">Last name</Label>
                                    <Input
                                        id="lastName"
                                        name="lastName"
                                        type="text"
                                        placeholder="Doe"
                                        value={formData.lastName}
                                        onChange={handleChange}
                                        disabled={isLoading}
                                        autoComplete="family-name"
                                        required
                                        className="h-12 rounded-xl border-slate-200 bg-white px-4 shadow-sm focus-visible:ring-emerald-700"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="email" className="text-sm font-semibold text-slate-700">Email address</Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder="you@example.com"
                                    value={formData.email}
                                    onChange={handleChange}
                                    disabled={isLoading}
                                    autoComplete="email"
                                    required
                                    className="h-12 rounded-xl border-slate-200 bg-white px-4 shadow-sm focus-visible:ring-emerald-700"
                                />
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="password" className="text-sm font-semibold text-slate-700">Password</Label>
                                    <div className="relative">
                                        <Input
                                            id="password"
                                            name="password"
                                            type={showPassword ? "text" : "password"}
                                            placeholder="Create password"
                                            value={formData.password}
                                            onChange={handleChange}
                                            disabled={isLoading}
                                            autoComplete="new-password"
                                            required
                                            className="h-12 rounded-xl border-slate-200 bg-white px-4 pr-11 shadow-sm focus-visible:ring-emerald-700"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((value) => !value)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:text-emerald-800"
                                            aria-label={showPassword ? "Hide password" : "Show password"}
                                        >
                                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="confirmPassword" className="text-sm font-semibold text-slate-700">Confirm password</Label>
                                    <div className="relative">
                                        <Input
                                            id="confirmPassword"
                                            name="confirmPassword"
                                            type={showConfirmPassword ? "text" : "password"}
                                            placeholder="Repeat password"
                                            value={formData.confirmPassword}
                                            onChange={handleChange}
                                            disabled={isLoading}
                                            autoComplete="new-password"
                                            required
                                            className="h-12 rounded-xl border-slate-200 bg-white px-4 pr-11 shadow-sm focus-visible:ring-emerald-700"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword((value) => !value)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition hover:text-emerald-800"
                                            aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                                        >
                                            {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-start gap-2">
                                <Checkbox
                                    id="termsAccepted"
                                    checked={formData.termsAccepted}
                                    onCheckedChange={(checked) => {
                                        setFormData((prev) => ({
                                            ...prev,
                                            termsAccepted: checked === true,
                                        }));
                                        setErrorMessage("");
                                    }}
                                    disabled={isLoading}
                                    aria-describedby="terms-description"
                                />
                                <Label
                                    htmlFor="termsAccepted"
                                    id="terms-description"
                                    className="text-sm leading-5 font-normal"
                                >
                                    I have read and agree to the{" "}
                                    <Link
                                        to="/terms"
                                        target="_blank"
                                        rel="noreferrer"
                                        className="font-semibold text-primary underline-offset-4 hover:underline"
                                    >
                                        Terms and Conditions
                                    </Link>
                                    .
                                </Label>
                            </div>

                            <Button
                                type="submit"
                                disabled={isLoading}
                                className="mt-2 h-12 w-full rounded-xl bg-emerald-800 text-base font-semibold shadow-lg shadow-emerald-900/10 transition hover:bg-emerald-900"
                            >
                                {isLoading ? (
                                    <>
                                        <Loader2 className="mr-2 size-4 animate-spin" />
                                        Creating account...
                                    </>
                                ) : (
                                    <>
                                        Create Account
                                        <ArrowRight className="ml-2 size-4" />
                                    </>
                                )}
                            </Button>
                        </form>

                        <div className="mt-7 border-t border-slate-200 pt-6 text-center text-sm text-slate-500">
                            Already have an account?{" "}
                            <button
                                type="button"
                                onClick={onNavigateToLogin}
                                className="font-semibold text-emerald-800 hover:underline"
                            >
                                Sign in
                            </button>
                        </div>
                        <p className="mt-6 text-center text-xs leading-5 text-slate-400">
                            By creating an account, you agree to be part of a respectful home-exchange community.
                        </p>
                    </div>
                </div>
            </section>
        </main>
    );
}
