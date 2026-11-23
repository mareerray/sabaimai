import { useState } from "react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import useSleepLogs from "./components/useSleepLogs";
import {
    formatDuration,
    shortDate,
    getDayList,
} from "./components/sleepFormat";
import "./EnergyChart.css";

export default function SleepChart({ refreshKey = 0, month }) {
    const [days, setDays] = useState(7);
    const { logs, loading, error, retry } = useSleepLogs(days, refreshKey, month);

    const byDay = Object.fromEntries(logs.map((log) => [log.bedtime_date, log]));

    const data = getDayList(month, days).map((day) => {
        const row = byDay[day];
        return {
            day,
            label: shortDate(day),
            hours: row ? row.hours : null,
            duration_minutes: row ? row.duration_minutes : null,
        };
    });

    return (
        <section
            className="dashboard-panel dashboard-panel-wide energy-chart-panel"
            aria-labelledby="sleep-chart-heading"
        >
            <div className="energy-chart-header">
                <h2 id="sleep-chart-heading">Sleep trend</h2>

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
                <p role="status">Gathering your sleep…</p>
            ) : error ? (
                <div>
                    <p role="alert">{error}</p>
                    <button type="button" className="energy-chart-retry" onClick={retry}>
                        Try again
                    </button>
                </div>
            ) : logs.length === 0 ? (
                <p>
                    No sleep logged in this range yet. It will appear here whenever
                    you're ready.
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
                                <BarChart
                                    data={data}
                                    margin={{ top: 16, right: 16, bottom: 8, left: 0 }}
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
                                        domain={[0, 12]}
                                        ticks={[0, 3, 6, 9, 12]}
                                        unit="h"
                                        width={40}
                                        axisLine={false}
                                        tickLine={false}
                                        tick={{ fontSize: 12 }}
                                    />
                                    <Tooltip
                                        formatter={(_value, _name, item) => [
                                            formatDuration(item.payload.duration_minutes),
                                            "Sleep",
                                        ]}
                                        labelFormatter={(label) => `Night of ${label}`}
                                    />
                                    <Bar
                                        dataKey="hours"
                                        name="Sleep"
                                        fill="var(--color-accent)"
                                        radius={[6, 6, 0, 0]}
                                    />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                    <p className="energy-chart-note">
                        Each bar is the night you went to bed. Spaces simply mean
                        nothing was logged.
                    </p>
                </>
            )}
        </section>
    );
}