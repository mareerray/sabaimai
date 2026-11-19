import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import "./SymptomHeatmap.css";

const LABELS = ["None", "Mild", "Moderate", "Severe"];

const dateLabel = new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
});

const timeLabel = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Helsinki",
});

function formatDay(day) {
    // The API already chose the Helsinki date. Format it without shifting it.
    return dateLabel.format(new Date(`${day}T00:00:00Z`));
}

export default function SymptomHeatmap({month} = {}) {
    const [days, setDays] = useState(7);
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [selected, setSelected] = useState(null);

    const query = month
        ? `month=${encodeURIComponent(month)}`
        : "days=30";

    useEffect(() => {
        const controller = new AbortController();

        async function load() {
            try {
                const { data: auth, error: authError } =
                    await supabase.auth.getSession();

                if (authError || !auth.session) {
                    throw new Error("Please sign in again to view your symptoms.");
                }

                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/symptom-entries?${query}`,
                    {
                        signal: controller.signal,
                        headers: {
                            Authorization: `Bearer ${auth.session.access_token}`,
                        },
                    }
                );

                if (!response.ok) {
                    throw new Error("We couldn't load your symptom history.");
                }

                const result = await response.json();
                if (!controller.signal.aborted) setData(result);
            } catch (err) {
                if (!controller.signal.aborted) {
                    setError(err.message || "We couldn't load your symptom history.");
                }
            }
        }

        load();
        return () => controller.abort();
    }, [query]);

    function changeRange(nextDays) {
        if (nextDays === days) return;

        setSelected(null);
        setDays(nextDays);
    }

    const dates = data?.dates ?? [];
    const visibleDates = month ? dates : dates.slice(-days);
    const byCell = new Map();

    for (const entry of data?.entries ?? []) {
        const key = `${entry.symptom_id}:${entry.logged_date}`;
        if (!byCell.has(key)) byCell.set(key, []);
        byCell.get(key).push(entry);
    }

    return (
        <section
            className="dashboard-panel dashboard-panel-wide symptom-heatmap"
            aria-labelledby="symptom-heatmap-heading"
        >
            <h2 id="symptom-heatmap-heading">Symptoms over time</h2>

            {!month &&  (  
            <div className="heatmap-range" role="group" aria-label="Date range">
                {[7, 30].map((range) => (
                    <button
                        key={range}
                        type="button"
                        aria-pressed={days === range}
                        onClick={() => changeRange(range)}
                    >
                        {range} days
                    </button>
                ))}
            </div>
            )}

            {error ? (
                <p role="alert">{error}</p>
            ) : !data ? (
                <p role="status">Loading your symptom history…</p>
            ) : data.symptoms.length === 0 ? (
                <p>Choose symptoms to track in Check-in to see them here.</p>
            ) : (
                <>
                    <p id="heatmap-legend" className="heatmap-legend">
                        — Not recorded · 0 None · 1 Mild · 2 Moderate · 3 Severe
                    </p>

                    <div
                        className="heatmap-scroll"
                        role="region"
                        aria-label="Symptom history table"
                        tabIndex={0}
                    >
                        <table aria-describedby="heatmap-legend" className="heatmap-table">
                            <caption >
                                Highest recorded severity each day · Helsinki time
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">Symptom</th>
                                    {visibleDates.map((day) => (
                                        <th key={day} scope="col">
                                            {formatDay(day)}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {data.symptoms.map((symptom) => (
                                    <tr key={symptom.id}>
                                        <th scope="row">{symptom.label}</th>

                                        {visibleDates.map((day) => {
                                            const entries = byCell.get(
                                                `${symptom.id}:${day}`
                                            );

                                            if (!entries) {
                                                return (
                                                    <td key={day}>
                                                        <span
                                                            className="heatmap-cell"
                                                            aria-label="Not recorded"
                                                        >
                                                            —
                                                        </span>
                                                    </td>
                                                );
                                            }

                                            const severity = Math.max(
                                                ...entries.map((entry) => entry.severity)
                                            );

                                            return (
                                                <td key={day}>
                                                    <button
                                                        type="button"
                                                        className="heatmap-cell"
                                                        data-severity={severity}
                                                        aria-label={
                                                            `${symptom.label}, ${formatDay(day)}: ` +
                                                            `${LABELS[severity]}. View entries`
                                                        }
                                                        onClick={() =>
                                                            setSelected({
                                                                label: symptom.label,
                                                                day,
                                                                entries,
                                                            })
                                                        }
                                                    >
                                                        {severity}
                                                    </button>
                                                </td>
                                            );
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div aria-live="polite">
                        {selected && (
                            <>
                                <h3>{selected.label} · {formatDay(selected.day)}</h3>
                                <ul>
                                    {selected.entries.map((entry) => (
                                        <li key={entry.id}>
                                            {timeLabel.format(new Date(entry.recorded_at))}
                                            {" · "}{LABELS[entry.severity]}
                                            {entry.note && ` — ${entry.note}`}
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </div>
                </>
            )}
        </section>
    );
}