
import { useEffect, useState } from "react";

const API_URL =
    import.meta.env.VITE_API_URL || "http://localhost:8080";

function VerifyEmailPage() {
    const [status, setStatus] = useState<
        "loading" | "success" | "error"
    >("loading");

    const [message, setMessage] = useState(
        "Verifying your email..."
    );

    useEffect(() => {
        const verifyEmail = async () => {
            const params = new URLSearchParams(
                window.location.search
            );

            const token = params.get("token");

            if (!token) {
                setStatus("error");
                setMessage("Verification token is missing.");
                return;
            }

            try {
                const response = await fetch(
                    `${API_URL}/api/v1/auth/verify-email?token=${encodeURIComponent(token)}`
                );

                const responseMessage = await response.text();

                if (!response.ok) {
                    throw new Error(
                        responseMessage || "Email verification failed."
                    );
                }

                setStatus("success");
                setMessage("Your email has been verified successfully!");
            } catch (error) {
                setStatus("error");

                setMessage(
                    error instanceof Error
                        ? error.message
                        : "Email verification failed."
                );
            }
        };

        verifyEmail();
    }, []);

    return (
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
            <div className="w-full max-w-md rounded-xl border bg-card p-8 text-center shadow-sm">
                <h1 className="text-2xl font-bold">
                    Verify your LifeSwap email
                </h1>

                <p className="mt-4 text-muted-foreground">
                    {message}
                </p>

                {status === "loading" && (
                    <p className="mt-4">Please wait...</p>
                )}

                {status === "success" && (
                    <a
                        href="/"
                        className="mt-6 inline-block rounded-md bg-primary px-6 py-2 text-primary-foreground"
                    >
                        Go to LifeSwap
                    </a>
                )}

                {status === "error" && (
                    <a
                        href="/"
                        className="mt-6 inline-block rounded-md border px-6 py-2"
                    >
                        Back to LifeSwap
                    </a>
                )}
            </div>
        </div>
    );
}

export default VerifyEmailPage;
