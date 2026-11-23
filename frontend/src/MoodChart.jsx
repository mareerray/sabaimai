import { useEffect, useState } from "react";
import { formatMonthAxisDate, getMonthlyPoints } from "./components/checkInMonth";
import {
    CartesianGrid,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { supabase } from "./supabaseClient";
import "./MoodChart.css";

const MOODS = {
    1: "Not great",
    2: "Low",
    3: "Okay",
    4: "Good",
    5: "Great",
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

function MoodTooltip({ active, payload }) {
    const entry = payload?.[0]?.payload;

    if (!active || !entry || entry.mood == null) {
        return null;
    }

    return (
        <div className="mood-chart-tooltip">
            <p>{MOODS[entry.mood]}</p>
            <p>{formatDateTime(entry.timestamp)}</p>
            {entry.note && <p>{entry.note}</p>}
        </div>
    );
}

export default function MoodChart({ month }) {
    const [logs, setLogs] = useState([]);
    const [days, setDays] = useState(7);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        let ignore = false;
        const controller = new AbortController();

        async function loadMoods() {
            setLoading(true);
            setError("");

            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (sessionError || !data.session) {
                    throw new Error("Please sign in again to view your moods.");
                }

                if (ignore) return;

                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/check_ins`,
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
                            ? "Please sign in again to view your moods."
                            : "We couldn't load your check-ins just now."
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
                            : "We couldn't connect just now."
                    );
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        loadMoods();

        return () => {
            ignore = true;
            controller.abort();
        };
    }, [retryKey]);

    const end = new Date();
    const start = new Date(end);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));

    const rollingEntries = logs
        .map((log) => ({
            ...log,
            timestamp: new Date(log.created_at).getTime(),
        }))
        .filter(
            (log) =>
                log.mood != null &&
                log.timestamp >= start.getTime() &&
                log.timestamp <= end.getTime()
        )
        .sort((a, b) => a.timestamp - b.timestamp);

    const monthly = month ? getMonthlyPoints(logs, month, "mood") : null;
    const entries = monthly?.entries ?? rollingEntries;

    const xDomain = monthly?.domain ?? [start.getTime(), end.getTime()];
    const monthTicks = monthly
        ? [2, 6, 10, 14, 18, 22, 26, 30].map(
            (day) => monthly.domain[0] + (day - 1) * 86_400_000
        )
        : undefined;

    const tickCount = 6;

    const rollingTicks = Array.from({ length: tickCount }, (_, index) => {
        const date = new Date(start);
        const dayOffset = Math.round((index * (days - 1)) / (tickCount - 1));

        date.setDate(date.getDate() + dayOffset);
        return date.getTime();
    });

    const chartData = entries;

    const newestFirst = [...entries].sort(
        (a, b) => b.timestamp - a.timestamp
    );

    return (
        <section
            className="dashboard-panel dashboard-panel-wide mood-chart-panel"
            aria-labelledby="mood-chart-heading"
            aria-busy={loading}
        >
            <div className="mood-chart-header">
                <h2 id="mood-chart-heading">Mood over time</h2>

                {!month && (
                    <div className="mood-chart-range" role="group" aria-label="Date range">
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
                <p role="status">Gathering your check-ins…</p>
            ) : error ? (
                <div>
                    <p role="alert">{error}</p>
                    <button
                        type="button"
                        className="mood-chart-retry"
                        onClick={() => setRetryKey((value) => value + 1)}
                    >
                        Try again
                    </button>
                </div>
            ) : entries.length === 0 ? (
                <p>
                    No check-ins in this date range yet. Your moods will appear
                    here whenever you're ready.
                </p>
            ) : (
                <>
                    <p className="mood-chart-caption">
                        Each dot is one check-in. Gaps leave room for days without
                        an entry.
                    </p>
                    <div
                        className={month ? "history-chart-scroll" : undefined}
                        role={month ? "region" : undefined}
                        aria-label={month ? "Monthly mood chart" : undefined}
                        tabIndex={month ? 0 : undefined}
                    >
                        <div className={`mood-chart-canvas${month ? " history-chart-wide" : ""}`}>
                            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                                <LineChart
                                    data={chartData}
                                    margin={{ top: 16, right: 16, bottom: 8, left: 0 }}
                                    accessibilityLayer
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
                                        tickFormatter={monthly ? formatMonthAxisDate : formatDate}
                                        ticks={monthly ? monthTicks : rollingTicks}
                                        intervals={monthly ? undefined : 0}
                                        minTickGap={monthly ? 8 : 24}
                                        stroke="var(--color-text)"
                                        tick={{ fontSize: 12 }}
                                    />

                                    <YAxis
                                        domain={[1, 5]}
                                        ticks={[1, 2, 3, 4, 5]}
                                        tickFormatter={(value) => MOODS[value]}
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

                                    <Tooltip content={<MoodTooltip />} />

                                    <Line
                                        type="monotone"
                                        dataKey="mood"
                                        name="Mood"
                                        stroke="var(--color-text)"
                                        strokeWidth={2}
                                        connectNulls={false}
                                        isAnimationActive={false}
                                        dot={{
                                            r: 3,
                                            fill: "var(--color-primary)",
                                            stroke: "var(--color-text)",
                                            strokeWidth: 1.5,
                                        }}
                                        activeDot={{ r: 5 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                    <details className="mood-chart-details">
                        <summary>Read your check-ins</summary>

                        <ul>
                            {newestFirst.map((entry) => (
                                <li key={entry.id}>
                                    <time dateTime={entry.created_at}>
                                        {formatDateTime(entry.timestamp)}
                                    </time>
                                    {" — "}
                                    {MOODS[entry.mood]}
                                    {entry.note && <p>{entry.note}</p>}
                                </li>
                            ))}
                        </ul>
                    </details>
                </>
            )}
        </section>
    );
}