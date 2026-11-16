import { Link, Navigate, NavLink, Outlet } from "react-router";
import { LogOut } from "lucide-react";
import "./AppLayout.css";

export default function AppLayout({
    session,
    onSignOut,
    signingOut,
    authError,
}) {
    if (!session) {
        return <Navigate to="/signin" replace />;
    }

    return (
        <div className="member-app">
            <header className="member-header">
                <Link to="/" className="app-title member-brand">
                    SabaiMai
                </Link>

                <button
                    type="button"
                    className="member-signout"
                    onClick={onSignOut}
                    disabled={signingOut}
                >
                    <LogOut size={18} aria-hidden="true" />
                    <span>{signingOut ? "Signing out…" : "Sign out"}</span>
                </button>
            </header>

            {authError && (
                <p className="member-error" role="alert">
                    {authError}
                </p>
            )}

            <nav className="member-nav" aria-label="App navigation">
                <NavLink to="/dashboard">Dashboard</NavLink>
                <NavLink to="/cycle">Cycle</NavLink>
                <NavLink to="/support">Support</NavLink>
                <NavLink to="/check-in">Check in</NavLink>
            </nav>

            <main className="member-main">
                <Outlet />
            </main>
        </div>
    );
}