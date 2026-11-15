import { useState } from "react";
import MoodCheckIn from "./MoodCheckIn";
import "./App.css";

// const API_URL = import.meta.env.VITE_API_URL;

function App() {
  const [showCheckIn, setShowCheckIn] = useState(false);

  return (
    <>
      <header className="app-header">
        <h1 className="app-title">SabaiMai</h1>
      </header>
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
              A little space for you, through the changes of perimenopause.
              Pause, notice how you feel, and take each day at your own pace.
            </p>

            <button onClick={() => setShowCheckIn(true)}>
              Check in
            </button>

            {/* <p className="welcome-reassurance">
            You don’t need to have it all figured out.
          </p> */}

            {/* Check-in modal */}
            {showCheckIn && (
              <div className="modal-overlay" onClick={() => setShowCheckIn(false)}>
                <div
                  className="modal-card"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    className="modal-close-button"
                    onClick={() => setShowCheckIn(false)}
                    aria-label="Close"
                  >
                    ×
                  </button>
                  <MoodCheckIn onClose={() => setShowCheckIn(false)} />
                </div>
              </div>
            )}

          </div>
        </main>
      </div>
    </>
  );
}

export default App;