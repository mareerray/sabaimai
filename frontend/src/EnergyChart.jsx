import { useEffect, useState } from "react";
import { formatMonthAxisDate, getMonthlyPoints } from "./components/checkInMonth";
import { ENERGY_LABELS } from "./components/energyLabels";
import {
    Line,
    LineChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { supabase } from "./supabaseClient";
import "./EnergyChart.css";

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

export default function EnergyChart({ month }) {
    const [logs, setLogs] = useState([]);
    const [days, setDays] = useState(7);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        let ignore = false;

        async function loadEnergy() {
            setLoading(true);
            setError("");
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

    const rollingEntries = logs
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

    const monthly = month ? getMonthlyPoints(logs, month, "energy") : null;
    const entries = monthly?.entries ?? rollingEntries;
    const xDomain = monthly?.domain ?? [start.getTime(), end.getTime()];

    const monthTicks = monthly
        ? [2, 6, 10, 14, 18, 22, 26, 30].map(
            (day) => monthly.domain[0] + (day - 1) * 86_400_000
        )
        : undefined;

    const tickCount = 6;

    const dateTicks = Array.from({ length: tickCount }, (_, index) => {
        const date = new Date(start);
        const dayOffset = Math.round((index * (days - 1)) / (tickCount - 1));

        date.setDate(date.getDate() + dayOffset);
        return date.getTime();
    });

    return (
        <section
            className="dashboard-panel dashboard-panel-wide energy-chart-panel"
            aria-labelledby="energy-chart-heading"
        >
            <div className="energy-chart-header">
                <h2 id="energy-chart-heading">Energy trend</h2>

                {!month && (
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
                )}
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
                    <div
                        className={month ? "history-chart-scroll" : undefined}
                        role={month ? "region" : undefined}
                        aria-label={month ? "Monthly energy chart" : undefined}
                        tabIndex={month ? 0 : undefined}>
                        <div className={`energy-chart-canvas${month ? " history-chart-wide" : ""}`}>
                            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                                <LineChart
                                    data={entries}
                                    margin={{ top: 16, right: 16, bottom: 8, left: 0 }}
                                >
                                    <CartesianGrid
                                        vertical={false}
                                        stroke="var(--color-border)"
                                        strokeDasharray="3 5"
                                    />

                                    <XAxis
                                        dataKey={monthly ? "chartX" : "timestamp"}
                                        type="number"
                                        scale="time"
                                        domain={xDomain}
                                        ticks={monthly ? monthTicks : dateTicks}
                                        tickFormatter={monthly ? formatMonthAxisDate : formatDate}
                                        minTickGap={monthly ? 8 : 24}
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
                                        labelFormatter={(_axisValue, payload) => {
                                            const timestamp = payload?.[0]?.payload?.timestamp;
                                            return timestamp == null ? "" : formatDateTime(timestamp);
                                        }}
                                    />

                                    <Line
                                        type="monotone"
                                        dataKey="energy"
                                        name="Energy"
                                        stroke="var(--color-text)"
                                        strokeWidth={2}
                                        dot={{
                                            r: 3,
                                            fill: "var(--color-secondary)",
                                            stroke: "var(--color-text)",
                                            strokeWidth: 1.5,
                                        }}
                                        activeDot={{ r: 6 }}
                                        connectNulls
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                    <p className="energy-chart-note">
                        Each dot is an energy check-in. The line connects your check-ins, so a
    long stretch between dots means nothing was recorded in between.
                    </p>
                </>
            )}
        </section>
    );
}