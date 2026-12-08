import { useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "i18next";
import { useLocalizedMessage } from "@/i18n/useLocalizedMessage";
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
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import { Checkbox } from "@/components/ui/checkbox";
import { Link } from "react-router-dom";
import terraceImage from "../../assets/terasa.jpg";
import { apiErrorText, localizeApiError } from "@/i18n/apiErrors";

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
    const { t } = useTranslation();
    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        password: "",
        confirmPassword: "",
        termsAccepted: false,
    });
    const [errorMessage, setErrorMessage] = useLocalizedMessage();
    const [successMessage, setSuccessMessage] = useLocalizedMessage();
    const [isLoading, setIsLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
        setErrorMessage(null);
        setSuccessMessage(null);
    };

    const validateForm = (): boolean => {
        if (
            !formData.firstName.trim() ||
            !formData.lastName.trim() ||
            !formData.email.trim() ||
            !formData.password ||
            !formData.confirmPassword
        ) {
            setErrorMessage(() => i18n.t("auth.errors.allFieldsRequired"));
            return false;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email.trim())) {
            setErrorMessage(() => i18n.t("auth.errors.invalidEmail"));
            return false;
        }

        if (formData.password !== formData.confirmPassword) {
            setErrorMessage(() => i18n.t("auth.errors.passwordsDoNotMatch"));
            return false;
        }

        if (!formData.termsAccepted) {
            setErrorMessage(() => i18n.t("terms.mustAccept"));
            return false;
        }

        return true;
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setErrorMessage(null);
        setSuccessMessage(null);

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
                setErrorMessage(() => localizeApiError(apiErrorText(data), i18n.t("auth.errors.registrationFailed")));
                return;
            }

            if (data?.id) {
                onRegisterSuccess?.();
            }

            setSuccessMessage(() => i18n.t("auth.register.success"));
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
            setErrorMessage(() => i18n.t("common.genericError"));
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-[#f5f7f2] text-slate-900 lg:grid lg:grid-cols-[0.95fr_1.05fr]">
            <section className="relative min-h-[300px] overflow-hidden bg-emerald-950 sm:min-h-[340px] lg:min-h-screen">
                <img
                    src={terraceImage}
                    alt={t("auth.heroImageAlt")}
                    className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-950/80 via-emerald-950/35 to-slate-950/55" />
                <div className="relative z-10 flex min-h-[300px] flex-col justify-between p-6 sm:min-h-[340px] sm:p-10 lg:min-h-screen lg:p-12 xl:p-16">
                    <button
                        type="button"
                        onClick={onNavigateBack}
                        className="flex w-fit items-center gap-3 text-white"
                        aria-label={t("auth.backToLifeSwapHome")}
                    >
                        <span className="flex size-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
                            <House className="size-6" />
                        </span>
                        <span className="text-2xl font-bold tracking-tight">LifeSwap</span>
                    </button>

                    <div className="max-w-xl py-6 text-white sm:py-8 lg:pb-8">
                        <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm font-medium backdrop-blur">
                            <ShieldCheck className="size-4" />
                            {t("auth.register.badge")}
                        </span>
                        <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl xl:text-6xl">
                            {t("auth.register.titleLine1")}
                            <span className="block text-emerald-200">{t("auth.register.titleLine2")}</span>
                        </h1>
                        <p className="mt-3 max-w-lg text-sm leading-6 text-white/80 sm:mt-4 sm:text-base sm:leading-7 xl:mt-6 xl:text-lg">
                            {t("auth.register.description")}
                        </p>
                    </div>

                    <p className="text-xs text-white/65 sm:text-sm">
                        {t("auth.register.tagline")}
                    </p>
                </div>
            </section>

            <section className="flex min-h-[60vh] flex-col lg:min-h-screen">
                <header className="flex items-center justify-between gap-3 px-6 py-4 sm:px-10 sm:py-5 lg:justify-end lg:px-12">
                    <LanguageSwitcher />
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
                        {t("auth.backToHome")}
                    </Button>
                </header>

                <div className="flex flex-1 items-center justify-center px-6 pb-10 pt-2 sm:px-10">
                    <div className="w-full max-w-lg">
                        <div className="mb-7">
                            <span className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
                                {t("auth.register.eyebrow")}
                            </span>
                            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                                {t("auth.register.title")}
                            </h2>
                            <p className="mt-3 leading-6 text-slate-500">
                                {t("auth.register.subtitle")}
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
                                            {t("auth.register.setUpProfile")}
                                            <ArrowRight className="ml-2 size-4" />
                                        </Button>
                                    )}
                                </div>
                            )}

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <Label htmlFor="firstName" className="text-sm font-semibold text-slate-700">{t("auth.register.firstName")}</Label>
                                    <Input
                                        id="firstName"
                                        name="firstName"
                                        type="text"
                                        placeholder={t("auth.register.firstNamePlaceholder")}
                                        value={formData.firstName}
                                        onChange={handleChange}
                                        disabled={isLoading}
                                        autoComplete="given-name"
                                        required
                                        className="h-12 rounded-xl border-slate-200 bg-white px-4 shadow-sm focus-visible:ring-emerald-700"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="lastName" className="text-sm font-semibold text-slate-700">{t("auth.register.lastName")}</Label>
                                    <Input
                                        id="lastName"
                                        name="lastName"
                                        type="text"
                                        placeholder={t("auth.register.lastNamePlaceholder")}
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
                                <Label htmlFor="email" className="text-sm font-semibold text-slate-700">{t("auth.emailLabel")}</Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder={t("auth.emailPlaceholder")}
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
                                    <Label htmlFor="password" className="text-sm font-semibold text-slate-700">{t("auth.passwordLabel")}</Label>
                                    <div className="relative">
                                        <Input
                                            id="password"
                                            name="password"
                                            type={showPassword ? "text" : "password"}
                                            placeholder={t("auth.register.passwordPlaceholder")}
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
                                            aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                                        >
                                            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                                        </button>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="confirmPassword" className="text-sm font-semibold text-slate-700">{t("auth.register.confirmPassword")}</Label>
                                    <div className="relative">
                                        <Input
                                            id="confirmPassword"
                                            name="confirmPassword"
                                            type={showConfirmPassword ? "text" : "password"}
                                            placeholder={t("auth.register.confirmPasswordPlaceholder")}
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
                                            aria-label={showConfirmPassword ? t("auth.register.hideConfirmPassword") : t("auth.register.showConfirmPassword")}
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
                                        setErrorMessage(null);
                                    }}
                                    disabled={isLoading}
                                    aria-describedby="terms-description"
                                />
                                <Label
                                    htmlFor="termsAccepted"
                                    id="terms-description"
                                    className="text-sm leading-5 font-normal"
                                >
                                    {t("terms.acceptPrefix")}{" "}
                                    <Link
                                        to="/terms"
                                        target="_blank"
                                        rel="noreferrer"
                                        className="font-semibold text-primary underline-offset-4 hover:underline"
                                    >
                                        {t("terms.link")}
                                    </Link>
                                    {t("terms.acceptSuffix")}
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
                                        {t("auth.register.submitting")}
                                    </>
                                ) : (
                                    <>
                                        {t("auth.register.submit")}
                                        <ArrowRight className="ml-2 size-4" />
                                    </>
                                )}
                            </Button>
                        </form>

                        <div className="mt-7 border-t border-slate-200 pt-6 text-center text-sm text-slate-500">
                            {t("auth.register.haveAccount")}{" "}
                            <button
                                type="button"
                                onClick={onNavigateToLogin}
                                className="font-semibold text-emerald-800 hover:underline"
                            >
                                {t("auth.register.signIn")}
                            </button>
                        </div>
                        <p className="mt-6 text-center text-xs leading-5 text-slate-400">
                            {t("auth.register.disclaimer")}
                        </p>
                    </div>
                </div>
            </section>
        </main>
    );
}
