import { useState } from "react";
import { House, ArrowLeft, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Link } from "react-router-dom";
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

// Extract API URL from environment variables outside the component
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

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData((prev) => ({
            ...prev,
            [e.target.name]: e.target.value,
        }));
        setErrorMessage("");
        setSuccessMessage("");
    };

    const validateForm = (): boolean => {
        // FE validation: non-empty required fields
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

        // FE validation: valid email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email.trim())) {
            setErrorMessage("Please enter a valid email address.");
            return false;
        }

        // FE validation: password confirmation check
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

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMessage("");
        setSuccessMessage("");

        if (!validateForm()) {
            return;
        }

        setIsLoading(true);

        try {
            // Connect to registration API using environment variable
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
            // Log actual error details for debugging purposes
            console.error("Registration request error:", err);
            // Display a generic friendly error message to the user
            setErrorMessage("Something went wrong. Please try again later.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-background text-foreground flex flex-col">
            <header className="border-b border-border">
                <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
                    <div
                        className="flex items-center gap-2 cursor-pointer"
                        onClick={onNavigateBack}
                    >
                        <House className="size-6 text-primary" />
                        <span className="text-xl font-bold">LifeSwap</span>
                    </div>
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

            <div className="flex flex-1 items-center justify-center p-6">
                <Card className="w-full max-w-md shadow-md">
                    <CardHeader className="text-center">
                        <CardTitle className="text-2xl font-bold">
                            Create an account
                        </CardTitle>
                        <CardDescription>
                            Join the LifeSwap community and start exchanging homes
                        </CardDescription>
                    </CardHeader>

                    <form onSubmit={handleSubmit}>
                        <CardContent className="space-y-4">
                            {/* Dynamic error message */}
                            {errorMessage && (
                                <div className="flex items-center gap-2 rounded-md bg-destructive/15 p-3 text-sm font-medium text-destructive">
                                    <AlertCircle className="size-4 shrink-0" />
                                    <span>{errorMessage}</span>
                                </div>
                            )}

                            {/* Success message */}
                            {successMessage && (
                                <div className="space-y-3">
                                    <div className="flex items-center gap-2 rounded-md bg-emerald-500/15 p-3 text-sm font-medium text-emerald-600 dark:text-emerald-400">
                                        <CheckCircle2 className="size-4 shrink-0" />
                                        <span>{successMessage}</span>
                                    </div>
                                    {onNavigateToProfile && (
                                        <Button
                                            type="button"
                                            className="w-full gap-2 font-semibold"
                                            onClick={onNavigateToProfile}
                                        >
                                            Set Up Your Profile &rarr;
                                        </Button>
                                    )}
                                </div>
                            )}

                            {/* First Name & Last Name */}
                            <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-2">
                                    <Label htmlFor="firstName">First Name</Label>
                                    <Input
                                        id="firstName"
                                        name="firstName"
                                        type="text"
                                        placeholder="Jane"
                                        value={formData.firstName}
                                        onChange={handleChange}
                                        disabled={isLoading}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="lastName">Last Name</Label>
                                    <Input
                                        id="lastName"
                                        name="lastName"
                                        type="text"
                                        placeholder="Doe"
                                        value={formData.lastName}
                                        onChange={handleChange}
                                        disabled={isLoading}
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    name="email"
                                    type="email"
                                    placeholder="name@lifeswap.com"
                                    value={formData.email}
                                    onChange={handleChange}
                                    disabled={isLoading}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="password">Password</Label>
                                <Input
                                    id="password"
                                    name="password"
                                    type="password"
                                    placeholder="••••••••"
                                    value={formData.password}
                                    onChange={handleChange}
                                    disabled={isLoading}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="confirmPassword">Confirm Password</Label>
                                <Input
                                    id="confirmPassword"
                                    name="confirmPassword"
                                    type="password"
                                    placeholder="••••••••"
                                    value={formData.confirmPassword}
                                    onChange={handleChange}
                                    disabled={isLoading}
                                />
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
                        </CardContent>

                        <CardFooter className="flex flex-col gap-3 mt-2">
                            <Button type="submit" className="w-full" disabled={isLoading}>
                                {isLoading ? (
                                    <>
                                        <Loader2 className="mr-2 size-4 animate-spin" />
                                        Creating account...
                                    </>
                                ) : (
                                    "Sign Up"
                                )}
                            </Button>
                            <p className="text-xs text-muted-foreground text-center">
                                Already have an account?{" "}
                                <button
                                    type="button"
                                    onClick={onNavigateToLogin}
                                    className="text-primary hover:underline font-semibold"
                                >
                                    Sign in
                                </button>
                            </p>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </main>
    );
}