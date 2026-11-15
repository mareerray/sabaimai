import { Link, Navigate } from "react-router";
import AuthForm from "./AuthForm";
import "./SignInPage.css";

export default function SignInPage({ session }) {
    if (session) {
        return <Navigate to="/dashboard" replace />;
    }

    return (
        <main className="signin-page">
            <div className="signin-card">
                <Link to="/" className="signin-back">
                    ← Back to SabaiMai
                </Link>

                <AuthForm />
            </div>
        </main>
    );
}