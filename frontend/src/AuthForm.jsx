import { useState } from "react";
import { supabase } from "./supabaseClient";
import "./AuthForm.css";

const DEMO_EMAIL = import.meta.env.VITE_DEMO_EMAIL;
const DEMO_PASSWORD = import.meta.env.VITE_DEMO_PASSWORD;

export default function AuthForm() {
    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function handleSubmit(e) {
        e.preventDefault();
        setIsLoading(true);
        setMessage("");
        setError("");

        const credentials = {
            email: email.trim(),
            password,
        };

        try {
            const { data, error: authError } = isSignUp
                ? await supabase.auth.signUp(credentials)
                : await supabase.auth.signInWithPassword(credentials);

            if (authError) {
                setError(authError.message);
                return;
            }

            setPassword("");

            if (isSignUp && !data.session) {
                setMessage(
                    "Please check your email to confirm your account. Then come back to sign in."
                );
            } else {
                setMessage("You're signed in. Welcome to SabaiMai.");
            }
        } catch {
            setError("We couldn't connect just now. Would you like to try again?");
        } finally {
            setIsLoading(false);
        }
    }

    async function handleDemoSignIn() {
        if (isLoading) return;

        setMessage("");
        setError("");

        if (!DEMO_EMAIL || !DEMO_PASSWORD) {
            setError("The demo isn't available just now.");
            return;
        }

        setIsLoading(true);

        try {
            const { error: authError } =
                await supabase.auth.signInWithPassword({
                    email: DEMO_EMAIL,
                    password: DEMO_PASSWORD,
                });

            if (authError) {
                setError("We couldn't open the demo just now. Please try again.");
                return;
            }

            setPassword("");
            setMessage("You're signed in to the demo.");
        } catch {
            setError("We couldn't connect just now. Would you like to try again?");
        } finally {
            setIsLoading(false);
        }
    }

    function toggleMode() {
        setIsSignUp((previous) => !previous);
        setPassword("");
        setMessage("");
        setError("");
    }

    return (
        <section className="auth-form" aria-labelledby="auth-heading">
            <h2 id="auth-heading">
                {isSignUp ? "A little space for you" : "Welcome back"}
            </h2>

            <p>
                {isSignUp
                    ? "Create your SabaiMai account."
                    : "Sign in to your SabaiMai account."}
            </p>

            <form onSubmit={handleSubmit}>
                <label htmlFor="auth-email">Email</label>
                <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    required
                />

                <label htmlFor="auth-password">Password</label>
                <input
                    id="auth-password"
                    type="password"
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    required
                />

                <button type="submit" disabled={isLoading}>
                    {isLoading
                        ? "One moment…"
                        : isSignUp
                            ? "Create account"
                            : "Sign in"}
                </button>
            </form>

            {!isSignUp && (
                <div className="auth-demo">
                    <button
                        type="button"
                        className="auth-demo-button"
                        onClick={handleDemoSignIn}
                        disabled={isLoading}
                    >
                        Try demo
                    </button>

                    <p>
                        Explore with fictional sample data.
                        Please don't enter personal information.
                    </p>
                </div>
            )}

            {message && <p role="status">{message}</p>}
            {error && <p role="alert">{error}</p>}

            <button
                type="button"
                className="auth-switch"
                onClick={toggleMode}
                disabled={isLoading}
            >
                {isSignUp
                    ? "Already have an account? Sign in"
                    : "New here? Create an account"}
            </button>
        </section>
    );
}