import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    AlertCircle,
    ArrowLeft,
    CheckCircle2,
    House,
    Loader2,
    Mail,
    MailCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { getAuthHeaders, USER_KEY } from "@/lib/auth";
import LanguageSwitcher from "@/components/common/LanguageSwitcher";
import i18n from "@/i18n";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8080").replace(/\/$/, "");
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface EmailVerificationPageProps {
    onNavigateBack: () => void;
    onNavigateToLogin: () => void;
    initialEmail?: string;
}

type VerificationState = "loading" | "success" | "error";

function getInitialEmail(initialEmail?: string): string {
    const queryEmail = new URLSearchParams(window.location.search).get("email");
    if (queryEmail) return queryEmail;
    if (initialEmail?.trim()) return initialEmail.trim();

    try {
        const storedUser = localStorage.getItem(USER_KEY);
        if (storedUser) {
            const user: unknown = JSON.parse(storedUser);
            if (user && typeof user === "object" && "email" in user && typeof user.email === "string") {
                return user.email;
            }
        }
    } catch {
        // Ignore invalid locally stored user data and let the user enter their email.
    }

    return "";
}

async function getApiError(response: Response, action: "verify" | "resend"): Promise<string> {
    if (response.status === 404 || response.status === 405) {
        return i18n.t("auth.verification.unavailable");
    }

    if (action === "verify" && [400, 401, 410].includes(response.status)) {
        return i18n.t("auth.verification.invalidLink");
    }

    const body: unknown = await response.json().catch(() => null);
    if (body && typeof body === "object") {
        const record = body as Record<string, unknown>;
        for (const key of ["message", "detail", "error"]) {
            if (typeof record[key] === "string") {
                return record[key];
            }
        }
    }

    return action === "verify"
        ? i18n.t("auth.verification.verifyFailedWithStatus", { status: response.status })
        : i18n.t("auth.verification.resendFailedWithStatus", { status: response.status });
}

export default function EmailVerificationPage({
    onNavigateBack,
    onNavigateToLogin,
    initialEmail,
}: EmailVerificationPageProps) {
    const { t } = useTranslation();
    const [verificationLink] = useState(() => {
        const query = new URLSearchParams(window.location.search);
        return {
            hasTokenParameter: query.has("token"),
            token: query.get("token") ?? "",
        };
    });
    const { hasTokenParameter, token } = verificationLink;
    const [verificationState, setVerificationState] = useState<VerificationState>("loading");
    const [verificationError, setVerificationError] = useState("");
    const [verificationAttempt, setVerificationAttempt] = useState(0);
    const [email, setEmail] = useState(() => getInitialEmail(initialEmail));
    const [resendLoading, setResendLoading] = useState(false);
    const [resendError, setResendError] = useState("");
    const [resendSuccess, setResendSuccess] = useState("");

    useEffect(() => {
        if (!hasTokenParameter) return;

        const url = new URL(window.location.href);
        url.searchParams.delete("token");
        window.history.replaceState(
            window.history.state,
            "",
            `${url.pathname}${url.search}${url.hash}`,
        );
    }, [hasTokenParameter]);

    useEffect(() => {
        if (!hasTokenParameter) return;

        const controller = new AbortController();
        const verifyEmail = async () => {
            const trimmedToken = token.trim();
            if (!trimmedToken) {
                setVerificationState("error");
                setVerificationError(i18n.t("auth.verification.missingToken"));
                return;
            }

            setVerificationState("loading");
            setVerificationError("");
            try {
                const response = await fetch(`${API_URL}/api/v1/auth/verify-email`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        ...getAuthHeaders(),
                    },
                    body: JSON.stringify({ token: trimmedToken }),
                    signal: controller.signal,
                });

                if (!response.ok) {
                    throw new Error(await getApiError(response, "verify"));
                }

                if (!controller.signal.aborted) setVerificationState("success");
            } catch (error) {
                if (controller.signal.aborted) return;
                setVerificationState("error");
                setVerificationError(error instanceof Error ? error.message : i18n.t("auth.verification.verifyFailed"));
            }
        };

        void verifyEmail();
        return () => controller.abort();
    }, [hasTokenParameter, token, verificationAttempt]);

    const handleResend = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setResendError("");
        setResendSuccess("");

        const trimmedEmail = email.trim();
        if (!trimmedEmail) {
            setResendError(t("auth.verification.enterEmail"));
            return;
        }
        if (!EMAIL_PATTERN.test(trimmedEmail)) {
            setResendError(t("auth.errors.invalidEmail"));
            return;
        }

        setResendLoading(true);
        try {
            const response = await fetch(`${API_URL}/api/v1/auth/resend-verification`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    ...getAuthHeaders(),
                },
                body: JSON.stringify({ email: trimmedEmail }),
            });

            if (!response.ok) {
                throw new Error(await getApiError(response, "resend"));
            }

            setResendSuccess(t("auth.verification.resendSuccess"));
        } catch (error) {
            setResendError(error instanceof Error ? error.message : t("auth.verification.resendFailed"));
        } finally {
            setResendLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-background text-foreground flex flex-col">
            <header className="border-b border-border">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
                    <div className="flex items-center gap-2">
                        <House className="size-6 text-primary" />
                        <span className="text-xl font-bold">LifeSwap</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <LanguageSwitcher />
                        <Button variant="ghost" size="sm" onClick={onNavigateBack} className="gap-2">
                            <ArrowLeft className="size-4" /> {t("common.back")}
                        </Button>
                    </div>
                </div>
            </header>

            <div className="flex flex-1 flex-col items-center justify-center gap-6 p-6">
                {hasTokenParameter && (
                    <Card className="w-full max-w-md shadow-md">
                        <CardHeader className="text-center">
                            <CardTitle className="text-2xl font-bold">{t("auth.verification.title")}</CardTitle>
                            <CardDescription>
                                {t("auth.verification.description")}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {verificationState === "loading" ? (
                                <div role="status" className="flex items-center justify-center gap-2 py-3 text-sm text-muted-foreground">
                                    <Loader2 className="size-5 animate-spin text-primary" />
                                    {t("auth.verification.verifying")}
                                </div>
                            ) : verificationState === "success" ? (
                                <div role="status" className="flex items-center gap-2 rounded-md bg-emerald-500/15 p-3 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 className="size-4 shrink-0" />
                                    <span>{t("auth.verification.verified")}</span>
                                </div>
                            ) : (
                                <div role="alert" className="flex items-center gap-2 rounded-md bg-destructive/15 p-3 text-sm font-medium text-destructive">
                                    <AlertCircle className="size-4 shrink-0" />
                                    <span>{verificationError}</span>
                                </div>
                            )}
                        </CardContent>
                        {verificationState === "success" ? (
                            <CardFooter>
                                <Button className="w-full" onClick={onNavigateToLogin}>{t("auth.verification.goToLogin")}</Button>
                            </CardFooter>
                        ) : verificationState === "error" ? (
                            <CardFooter className="flex flex-col gap-3">
                                <Button variant="outline" className="w-full" onClick={() => setVerificationAttempt((attempt) => attempt + 1)}>
                                    {t("auth.verification.tryAgain")}
                                </Button>
                                <Button className="w-full" onClick={onNavigateToLogin}>{t("auth.verification.goToLogin")}</Button>
                            </CardFooter>
                        ) : null}
                    </Card>
                )}

                <Card className="w-full max-w-md shadow-md">
                    <CardHeader className="text-center">
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                            {resendSuccess ? <MailCheck className="size-6" /> : <Mail className="size-6" />}
                        </div>
                        <CardTitle className="text-2xl font-bold">{t("auth.verification.resendTitle")}</CardTitle>
                        <CardDescription>
                            {t("auth.verification.resendDescription")}
                        </CardDescription>
                    </CardHeader>
                    <form onSubmit={handleResend}>
                        <CardContent className="space-y-4">
                            {resendError && (
                                <div role="alert" className="flex items-center gap-2 rounded-md bg-destructive/15 p-3 text-sm font-medium text-destructive">
                                    <AlertCircle className="size-4 shrink-0" />
                                    <span>{resendError}</span>
                                </div>
                            )}
                            {resendSuccess && (
                                <div role="status" className="flex items-center gap-2 rounded-md bg-emerald-500/15 p-3 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 className="size-4 shrink-0" />
                                    <span>{resendSuccess}</span>
                                </div>
                            )}
                            <div className="space-y-2">
                                <Label htmlFor="verification-email">{t("auth.verification.emailLabel")}</Label>
                                <Input
                                    id="verification-email"
                                    name="email"
                                    type="email"
                                    placeholder={t("auth.verification.emailPlaceholder")}
                                    autoComplete="email"
                                    value={email}
                                    onChange={(event) => {
                                        setEmail(event.target.value);
                                        setResendError("");
                                        setResendSuccess("");
                                    }}
                                    disabled={resendLoading}
                                    required
                                />
                            </div>
                        </CardContent>
                        <CardFooter className="flex flex-col gap-3">
                            <Button type="submit" className="w-full" disabled={resendLoading}>
                                {resendLoading ? (
                                    <>
                                        <Loader2 className="mr-2 size-4 animate-spin" />
                                        {t("auth.verification.sending")}
                                    </>
                                ) : (
                                    t("auth.verification.send")
                                )}
                            </Button>
                            <button
                                type="button"
                                onClick={onNavigateToLogin}
                                className="text-xs font-semibold text-primary hover:underline"
                            >
                                {t("auth.verification.backToLogin")}
                            </button>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </main>
    );
}
