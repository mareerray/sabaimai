import { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

export default function useSleepLogs(days = 7, refreshKey = 0, month = null) {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        let ignore = false;

        async function load() {
            setLoading(true);
            setError("");
            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();
                if (sessionError || !data.session) {
                    throw new Error("Please sign in again to view your sleep.");
                }

                const query = month ? `month=${month}` : `days=${days}`;
                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/sleep-logs?${query}`,
                    {
                        headers: {
                            Authorization: `Bearer ${data.session.access_token}`,
                        },
                    }
                );
                if (!response.ok) throw new Error("We couldn't load your sleep.");

                const rows = await response.json();
                if (!ignore) setLogs(rows);
            } catch (err) {
                if (!ignore) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "We couldn't connect just now."
                    );
                }
            } finally {
                if (!ignore) setLoading(false);
            }
        }

        load();
        return () => {
            ignore = true;
        };
    }, [days, month, refreshKey, retryKey]);

    return { logs, loading, error, retry: () => setRetryKey((n) => n + 1) };
}