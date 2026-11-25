import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router";
import { Info, LogIn, LogOut } from "lucide-react";
import { supabase } from "./supabaseClient";
import SignInPage from "./SignInPage";
import MoodCheckIn from "./MoodCheckIn";
import CyclePage from "./CyclePage";
import AppLayout from "./AppLayout";
import DashboardPage from "./DashboardPage";
import SupportPage from "./Supportpage";
import BreathingPage from "./BreathingPage";
import HistoryPage from "./HistoryPage";
import AboutPage from "./AboutPage";
import "./App.css";

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [authError, setAuthError] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  function handleCheckIn() {
    navigate(session ? "/check-in" : "/signin");
  }

  async function handleSignOut() {
    setSigningOut(true);
    setAuthError("");

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      navigate("/signin", { replace: true });
    } catch {
      setAuthError("Couldn't sign out just now. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  if (authLoading) {
    return (
      <main className="signin-page">
        <p role="status">One moment…</p>
      </main>
    );
  }

  return (
    <Routes>
      <Route
        path="/"
        element={
          <>
            {/* ===== SabaiMai header ===== */}
            <header className="app-header">
              <h1 className="app-title">
                <Link to="/"></Link>
                SabaiMai
              </h1>

              <div className="header-actions">

                {session ? (
                  <button
                    type="button"
                    className="auth-icon-button"
                    onClick={handleSignOut}
                    disabled={signingOut}
                    aria-label={signingOut ? "Signing out" : "Sign out"}
                    title="Sign out"
                  >
                    <LogOut size={18} aria-hidden="true" />
                  </button>
                ) : (
                  <Link
                    to="/signin"
                    className="auth-icon-button"
                    aria-label="Sign in"
                    title="Sign in"
                  >
                    <LogIn size={18} aria-hidden="true" />
                    <span>Sign in</span>
                  </Link>
                )}
              </div>

              

              {authError && <p role="alert">{authError}</p>}
            </header>

            {/* Body */}
            <div className="welcome-scene">
              <img
                src="/sabaimai-logo.png"
                alt=""
                aria-hidden="true"
                className="app-logo"
              />

              <main className="welcome-card">
                <div className="welcome-content">
                <Link to="/about" className="about-link">
                  <Info size={18} aria-hidden="true" />
                  <span>About SabaiMai</span>
                </Link>
                  <h1>A gentle beginning of <br />
                    your new becoming.</h1>

                  <p className="welcome-description">
                    A little space for you, through the changes of
                    perimenopause.<br />
                    Pause, notice how you feel, and take
                    each day at your own pace.
                  </p>

                  <button type="button" onClick={handleCheckIn}>
                    Check in
                  </button>
                </div>
              </main>
            </div>
          </>
        }
      />

      <Route path="/about" element={<AboutPage />} />

      <Route
        path="/signin"
        element={<SignInPage session={session} />}
      />
      <Route
        element={
          <AppLayout
            session={session}
            onSignOut={handleSignOut}
            signingOut={signingOut}
            authError={authError}
          />
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/cycle" element={<CyclePage />} />
        <Route path="/support" element={<SupportPage />} />
        <Route path="/breathing/:exerciseId" element={<BreathingPage />} />

        <Route
          path="/check-in"
          element={
            <section className="dashboard-panel checkin-page-panel">
              <MoodCheckIn
                onClose={() => navigate("/dashboard")}
              />
            </section>
          }
        />
      </Route>


      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;