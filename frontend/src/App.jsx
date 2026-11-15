import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router";
import { supabase } from "./supabaseClient";
import SignInPage from "./SignInPage";
import MoodCheckIn from "./MoodCheckIn";
import { LogIn, LogOut } from "lucide-react";
import "./App.css";

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [authError, setAuthError] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, currentSession) => {
      setSession(currentSession);
      setAuthLoading(false);

      if (event === "SIGNED_OUT") {
        setShowCheckIn(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  function handleCheckIn() {
    if (!session) {
      navigate("/signin");
      return;
    }

    setShowCheckIn(true);
  }

  async function handleSignOut() {
    setSigningOut(true);
    setAuthError("");

    try {
      const { error } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      setShowCheckIn(false);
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
              <h1 className="app-title">SabaiMai</h1>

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
                  <span>Sign out</span>
                </button>
              ) : (
                <Link
                  to="/signin"                  className="auth-icon-button"
                  aria-label="Sign in"
                  title="Sign in"
                >
                  <LogIn size={18} aria-hidden="true" />
                  <span>Sign in</span>
                </Link>
              )}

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
                  <h1>A gentle beginning.</h1>

                  <p className="welcome-description">
                    A little space for you, through the changes of
                    perimenopause. Pause, notice how you feel, and take
                    each day at your own pace.
                  </p>

                  <button type="button" onClick={handleCheckIn}>
                    Check in
                  </button>
                </div>
              </main>
            </div>

            {/* Check-in modal */}
            {showCheckIn && session && (
              <div
                className="modal-overlay"
                onClick={() => setShowCheckIn(false)}
              >
                <div
                  className="modal-card"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="modal-close-button"
                    onClick={() => setShowCheckIn(false)}
                    aria-label="Close"
                  >
                    ×
                  </button>

                  <MoodCheckIn
                    onClose={() => setShowCheckIn(false)}
                  />
                </div>
              </div>
            )}
          </>
        }
      />

      <Route
        path="/signin"
        element={<SignInPage session={session} />}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;