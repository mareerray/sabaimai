import { Link, Navigate, NavLink, Outlet } from "react-router";
import "./AppLayout.css";
import {
    Info,
    LogOut,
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
                <div className="member-header-actions">
                    <Link
                        to="/about"
                        className="member-about"
                        aria-label="About SabaiMai"
                        title="About SabaiMai"
                    >
                        <Info size={18} aria-hidden="true" />
                        <span>About</span>
                    </Link>

                    <button
                        type="button"
                        className="member-signout"
                        onClick={onSignOut}
                        disabled={signingOut}
                        aria-label={signingOut ? "Signing out" : "Log out"}
                        title="Log out"
                    >
                        <LogOut size={18} aria-hidden="true" />
                        {signingOut && <span>Signing out…</span>}
                    </button>
                </div>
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