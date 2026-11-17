import { useEffect, useState } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { supabase } from "./supabaseClient";
import "./EnergyChart.css";

const ENERGY_LABELS = {
    1: "Very low",
    2: "Low",
    3: "Moderate",
    4: "High",
    5: "Very high",
};

function formatDate(timestamp) {
    return new Date(timestamp).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
    });
}

function formatDateTime(timestamp) {
    return new Date(timestamp).toLocaleString(undefined, {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function EnergyChart() {
    const [logs, setLogs] = useState([]);
    const [days, setDays] = useState(7);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        let ignore = false;

        async function loadEnergy() {
            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (sessionError || !data.session) {
                    throw new Error("Please sign in again to view your energy.");
                }

                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/check_ins`,
                    {
                        headers: {
                            Authorization: `Bearer ${data.session.access_token}`,
                        },
                    }
                );

                if (!response.ok) {
                    throw new Error("We couldn't load your energy check-ins.");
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
                            : "We couldn't connect just now."
                    );
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        loadEnergy();

        return () => {
            ignore = true;
        };
    }, [retryKey]);

    const end = new Date();
    const start = new Date(end);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));

    const entries = logs
        .filter((log) => log.energy !== null && log.energy !== undefined)
        .map((log) => ({
            ...log,
            timestamp: new Date(log.created_at).getTime(),
        }))
        .filter(
            (log) =>
                log.timestamp >= start.getTime() &&
                log.timestamp <= end.getTime()
        )
        .sort((a, b) => a.timestamp - b.timestamp);

    // Pick four dates spread across the selected period.
    const dateTicks = Array.from({ length: 4 }, (_, index) => {
        const date = new Date(start);

        const dayOffset = Math.round(
            (index * (days - 1)) / 3
        );

        date.setDate(date.getDate() + dayOffset);

        return date.getTime();
    });

    return (
        <section
            className="dashboard-panel dashboard-panel-wide energy-chart-panel"
            aria-labelledby="energy-chart-heading"
        >
            <div className="energy-chart-header">
                <h2 id="energy-chart-heading">Energy over time</h2>

                <div className="energy-chart-range" role="group" aria-label="Date range">
                    {[7, 30].map((range) => (
                        <button
                            key={range}
                            type="button"
                            aria-pressed={days === range}
                            onClick={() => setDays(range)}
                        >
                            {range} days
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <p role="status">Gathering your energy check-ins…</p>
            ) : error ? (
                <div>
                    <p role="alert">{error}</p>
                    <button
                        type="button"
                        className="energy-chart-retry"
                        onClick={() => setRetryKey((value) => value + 1)}
                    >
                        Try again
                    </button>
                </div>
            ) : entries.length === 0 ? (
                <p>
                    No energy check-ins in this date range yet. Your energy will appear
                    here whenever you're ready.
                </p>
            ) : (
                <>
                    <div className="energy-chart-canvas">
                        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                            <BarChart
                                data={entries}
                                margin={{ top: 16, right: 16, bottom: 8, left: 0 }}
                            >
                                <CartesianGrid
                                    vertical={false}
                                    stroke="var(--color-border)"
                                    strokeDasharray="3 5"
                                />

                                <XAxis
                                    dataKey="timestamp"
                                    type="number"
                                    scale="time"
                                    domain={[start.getTime(), end.getTime()]}
                                    ticks={dateTicks}
                                    tickFormatter={formatDate}
                                    interval={0}
                                    padding={{ left: 16, right: 16 }}
                                    stroke="var(--color-text)"
                                    tick={{ fontSize: 12 }}
                                    tickMargin={8}
                                    axisLine={false}
                                    tickLine={false}
                                />

                                <YAxis
                                    domain={[0, 5]}
                                    ticks={[1, 2, 3, 4, 5]}
                                    tickFormatter={(value) => ENERGY_LABELS[value]}
                                    width={78}
                                    tick={{
                                        fill: "var(--color-text)",
                                        fontSize: 12,
                                        fontWeight: 400,
                                    }}
                                    tickMargin={8}
                                    axisLine={false}
                                    tickLine={false}
                                />

                                <Tooltip
                                    formatter={(value) => [ENERGY_LABELS[value], "Energy"]}
                                    labelFormatter={(timestamp) => formatDateTime(timestamp)}
                                />

                                <Bar
                                    dataKey="energy"
                                    name="Energy"
                                    fill="var(--color-accent)"
                                    radius={[6, 6, 0, 0]}
                                    barSize={24}
                                />
                            </BarChart>
                        </ResponsiveContainer>

                    </div>
                    <p className="energy-chart-note">
                        Each bar is an energy check-in. Spaces simply mean no
                        check-in was recorded.
                    </p>
                </>
            )}
        </section>
    );
}