import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import "./MoodHistory.css";

const MOOD_LABELS = {
    1: "Not great",
    2: "Low",
    3: "Okay",
    4: "Good",
    5: "Great",
};

export default function MoodHistory({ refreshKey = 0 }) {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        let ignore = false;
        const controller = new AbortController();

        async function loadHistory() {
            setLoading(true);
            setError("");

            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (sessionError || !data.session) {
                    throw new Error("Please sign in again to view your check-ins.");
                }

                if (ignore) return;

                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/mood-logs`,
                    {
                        headers: {
                            Authorization: `Bearer ${data.session.access_token}`,
                        },
                        signal: controller.signal,
                    }
                );

                if (!response.ok) {
                    throw new Error(
                        response.status === 401
                            ? "Please sign in again to view your check-ins."
                            : "We couldn't load your check-ins. Would you like to try again?"
                    );
                }

                const rows = await response.json();

                if (!ignore) {
                    setLogs(rows);
                }
            } catch (err) {
                if (!ignore) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "We couldn't load your check-ins just now."
                    );
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        loadHistory();

        return () => {
            ignore = true;
            controller.abort();
        };
    }, [refreshKey, retryKey]);

    return (
        <section
            className="mood-history"
            aria-labelledby="mood-history-heading"
            aria-busy={loading}
        >
            <h2 id="mood-history-heading">Your check-ins</h2>

            <p className="mood-history-intro">
                A little space to look back, without judgment.
            </p>

            {loading ? (
                <p role="status">Gathering your check-ins…</p>
            ) : error ? (
                <div>
                    <p role="alert">{error}</p>

                    <button
                        type="button"
                        className="history-retry"
                        onClick={() => setRetryKey((value) => value + 1)}
                    >
                        Try again
                    </button>
                </div>
            ) : logs.length === 0 ? (
                <p>Your saved check-ins will appear here whenever you're ready.</p>
            ) : (
                <ul className="mood-history-list">
                    {logs.map((log) => (
                        <li key={log.id} className="mood-history-entry">
                            <div className="mood-history-entry-header">
                                <h3>{MOOD_LABELS[log.mood] ?? "Check-in"}</h3>

                                <time dateTime={log.created_at}>
                                    {new Date(log.created_at).toLocaleString(undefined, {
                                        day: "numeric",
                                        month: "short",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                    })}
                                </time>
                            </div>

                            {log.note && (
                                <p className="mood-history-note">{log.note}</p>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}