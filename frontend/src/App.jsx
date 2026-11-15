import { useState } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL;

function App() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function checkConnection() {
    setIsLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/health`);

      if (!response.ok) {
        throw new Error(`Request failed: ${response.status}`);
      }

      const data = await response.json();
      setMessage(data.message);
    } catch {
      setError("Could not connect. Please check that FastAPI is running.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="welcome-scene">
      <img
        src="/sabaimai-logo.png"
        alt=""
        aria-hidden="true"
        className="app-logo"
      />

      <main className="welcome-card">
        <div className="welcome-content">
          <h1>SabaiMai</h1>
          <p>A gentle beginning.</p>

          <p className="welcome-description">
            A little space for you, through the changes of perimenopause.
            Pause, notice how you feel, and take each day at your own pace.
          </p>

          <p className="welcome-reassurance">
            You don’t need to have it all figured out.
          </p>

          <button onClick={checkConnection} disabled={isLoading}>
            {isLoading ? "Connecting…" : "Check backend connection"}
          </button>

          <p
            role="status"
            className={message ? "connection-message" : undefined}
          >
            {message}
          </p>

          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;