import { useEffect, useState } from "react";
import {
    Bar,
    CartesianGrid,
    ComposedChart,
    Legend,
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { supabase } from "./supabaseClient";
import useSleepLogs from "./components/useSleepLogs";
import { ENERGY_LABELS } from "./components/energyLabels";
import {
    addDays,
    formatDuration,
    shortDate,
    toLocalDay,
    getDayList,
} from "./components/sleepFormat";
import "./EnergyChart.css";

const SLEEP_NAME = "Sleep the night before";

export default function SleepEnergyChart({ refreshKey = 0, month }) {
    const [days, setDays] = useState(7);
    const {
        logs: sleep,
        loading,
        error: sleepError,
        retry,
    } = useSleepLogs(30, refreshKey, month);
    const [checkIns, setCheckIns] = useState([]);
    const [energyError, setEnergyError] = useState("");

    useEffect(() => {
        let ignore = false;

        async function loadEnergy() {
            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();
                if (sessionError || !data.session) {
                    throw new Error("Please sign in again.");
                }

                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/check_ins`,
                    {
                        headers: {
                            Authorization: `Bearer ${data.session.access_token}`,
                        },
                    }
                );
                if (!response.ok) throw new Error();

                const rows = await response.json();
                if (!ignore) setCheckIns(rows);
            } catch {
                if (!ignore) {
                    setEnergyError("We couldn't load your energy check-ins.");
                }
            }
        }

        loadEnergy();
        return () => {
            ignore = true;
        };
    }, [refreshKey]);

    // first energy check-in of each day (oldest first, keep the first one)
    const energyByDay = {};
    [...checkIns]
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        .forEach((c) => {
            if (c.energy == null) return;
            const day = toLocalDay(c.created_at);
            if (!(day in energyByDay)) energyByDay[day] = c.energy;
        });

    // night of day D is shown on day D + 1
    const sleepByWakeDay = {};
    sleep.forEach((s) => {
        sleepByWakeDay[addDays(s.bedtime_date, 1)] = s;
    });

    const data = getDayList(month, days).map((day) => {
        const sleepRow = sleepByWakeDay[day];

        return {
            day,
            label: shortDate(day),
            hours: sleepRow ? sleepRow.hours : null,
            duration_minutes: sleepRow ? sleepRow.duration_minutes : null,
            energy: energyByDay[day] ?? null,
        };
    });

    const maxHours = Math.max(0, ...data.map((d) => d.hours ?? 0));
    const hoursTop = maxHours > 10 ? 15 : 10;
    const hoursTicks = [0, 1, 2, 3, 4, 5].map((i) => (i * hoursTop) / 5);

    const hasAny = data.some((d) => d.hours !== null || d.energy !== null);
    const error = sleepError || energyError;

    return (
        <section
            className="dashboard-panel dashboard-panel-wide energy-chart-panel"
            aria-labelledby="sleep-energy-heading"
        >
            <div className="energy-chart-header">
                <h2 id="sleep-energy-heading">Sleep and energy together</h2>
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
                <p role="status">Gathering your sleep and energy…</p>
            ) : error ? (
                <div>
                    <p role="alert">{error}</p>
                    <button type="button" className="energy-chart-retry" onClick={retry}>
                        Try again
                    </button>
                </div>
            ) : !hasAny ? (
                <p>
                    Once you log sleep and energy, you can see how they move
                    together here.
                </p>
            ) : (
                <>
                    <div
                        className={month ? "history-chart-scroll" : undefined}
                        role={month ? "region" : undefined}
                        aria-label={month ? "Monthly sleep chart" : undefined}
                        tabIndex={month ? 0 : undefined}
                    >
                        <div className={`energy-chart-canvas${month ? " history-chart-wide" : ""}`}>
                            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                                <ComposedChart
                                    data={data}
                                    margin={{ top: 16, right: 8, bottom: 8, left: 0 }}
                                >
                                    <CartesianGrid
                                        yAxisId="energy"
                                        vertical={false}
                                        stroke="var(--color-border)"
                                        strokeDasharray="3 5"
                                    />
                                    <XAxis
                                        dataKey="label"
                                        interval="preserveStartEnd"
                                        minTickGap={24}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 12 }}
                                    />
                                    <YAxis
                                        yAxisId="sleep"
                                        domain={[0, hoursTop]}
                                        ticks={hoursTicks}
                                        unit="h"
                                        width={40}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 12 }}
                                    />
                                    <YAxis
                                        yAxisId="energy"
                                        orientation="right"
                                        domain={[0, 5]}
                                        ticks={[1, 2, 3, 4, 5]}
                                        tickFormatter={(value) => ENERGY_LABELS[value]}
                                        width={72}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 12 }}
                                    />
                                    <Tooltip
                                        formatter={(value, name, item) =>
                                            name === SLEEP_NAME
                                                ? [formatDuration(item.payload.duration_minutes), name]
                                                : [ENERGY_LABELS[value], "Energy"]
                                        }
                                    />
                                    <Legend />
                                    <Bar
                                        yAxisId="sleep"
                                        dataKey="hours"
                                        name={SLEEP_NAME}
                                        fill="var(--color-accent)"
                                        fillOpacity={0.85}
                                        radius={[6, 6, 0, 0]}
                                    />
                                    <Line
                                        type="monotone"
                                        yAxisId="energy"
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
                                        connectNulls
                                    />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                    <p className="energy-chart-note">
                        Each bar is the sleep from the night before that day. Each dot is your
                        first energy check-in of the day, and the line connects them.
                    </p>
                </>
            )}
        </section>
    );
}