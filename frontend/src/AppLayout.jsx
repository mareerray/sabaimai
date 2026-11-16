import { Link, Navigate, NavLink, Outlet } from "react-router";
import { LogOut } from "lucide-react";
import "./AppLayout.css";
import {
    LayoutDashboard,
    CalendarDays,
    HeartHandshake,
    ClipboardPenLine,
} from "lucide-react";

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

            <nav className="member-nav" aria-label="Main navigation">
                <NavLink to="/dashboard">
                    <LayoutDashboard size={22} aria-hidden="true" />
                    <span>Dashboard</span>
                </NavLink>

                <NavLink to="/cycle">
                    <CalendarDays size={22} aria-hidden="true" />
                    <span>Cycle</span>
                </NavLink>

                <NavLink to="/support">
                    <HeartHandshake size={22} aria-hidden="true" />
                    <span>Support</span>
                </NavLink>

                <NavLink to="/check-in">
                    <ClipboardPenLine size={22} aria-hidden="true" />
                    <span>Check in</span>
                </NavLink>
            </nav>

            <main className="member-main">
                <Outlet />
            </main>
        </div>
    );
}