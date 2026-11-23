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
import {
    addDays,
    formatDuration,
    shortDate,
    toLocalDay,
} from "./components/sleepFormat";
import "./EnergyChart.css";

const DAYS_SHOWN = 14;

export default function SleepEnergyChart({ refreshKey = 0 }) {
    const {
        logs: sleep,
        loading,
        error: sleepError,
        retry,
    } = useSleepLogs(30, refreshKey);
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

    // average energy per day
    const energyByDay = {};
    checkIns.forEach((c) => {
        if (c.energy == null) return;
        const day = toLocalDay(c.created_at);
        (energyByDay[day] ??= []).push(c.energy);
    });

    // night of day D shown on day D + 1
    const sleepByWakeDay = {};
    sleep.forEach((s) => {
        sleepByWakeDay[addDays(s.bedtime_date, 1)] = s;
    });

    const today = toLocalDay(new Date());
    const data = Array.from({ length: DAYS_SHOWN }, (_, i) => {
        const day = addDays(today, -(DAYS_SHOWN - 1 - i));
        const energyList = energyByDay[day];
        const sleepRow = sleepByWakeDay[day];

        return {
            day,
            label: shortDate(day),
            hours: sleepRow ? sleepRow.hours : null,
            duration_minutes: sleepRow ? sleepRow.duration_minutes : null,
            energy: energyList
                ? Math.round(
                      (energyList.reduce((a, b) => a + b, 0) / energyList.length) * 10
                  ) / 10
                : null,
        };
    });

    const hasAny = data.some((d) => d.hours !== null || d.energy !== null);
    const error = sleepError || energyError;

    return (
        <section
            className="dashboard-panel dashboard-panel-wide energy-chart-panel"
            aria-labelledby="sleep-energy-heading"
        >
            <h2 id="sleep-energy-heading">Sleep and energy together</h2>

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
                    <div className="energy-chart-canvas">
                        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                            <ComposedChart
                                data={data}
                                margin={{ top: 16, right: 8, bottom: 8, left: 0 }}
                            >
                                <CartesianGrid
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
                                    domain={[0, 12]}
                                    ticks={[0, 4, 8, 12]}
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
                                    width={28}
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12 }}
                                />
                                <Tooltip
                                    formatter={(value, name, item) =>
                                        name === "Sleep the night before"
                                            ? [
                                                formatDuration(
                                                    item.payload.duration_minutes
                                                ),
                                                name,
                                            ]
                                            : [value, name]
                                    }
                                />
                                <Legend />
                                <Bar
                                    yAxisId="sleep"
                                    dataKey="hours"
                                    name="Sleep the night before"
                                    fill="var(--color-accent)"
                                    fillOpacity={0.55}
                                    radius={[6, 6, 0, 0]}
                                />
                                <Line
                                    yAxisId="energy"
                                    dataKey="energy"
                                    name="Energy (1–5)"
                                    stroke="var(--color-text)"
                                    strokeWidth={2}
                                    dot={{
                                            r: 3,
                                            fill: "var(--color-secondary)",
                                            stroke: "var(--color-text)",
                                            strokeWidth: 1.5,
                                        }}
                                        activeDot={{ r: 5 }}
                                    connectNulls={false}
                                />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                    <p className="energy-chart-note">
                        Each bar is the sleep from the night before that day. The
                        line is your average energy. Gaps simply mean nothing was
                        logged.
                    </p>
                </>
            )}
        </section>
    );
}