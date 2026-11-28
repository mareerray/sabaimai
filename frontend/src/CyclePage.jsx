import { useEffect, useMemo, useState } from "react";
import { supabase } from "./supabaseClient";
import { Droplet } from "lucide-react";
import { toHelsinkiDay } from "./components/helsinkiTime";
import "./CyclePage.css";

const LEVELS = [
    { value: "spotting", label: "Spotting" },
    { value: "light", label: "Light" },
    { value: "medium", label: "Medium" },
    { value: "heavy", label: "Heavy" },
];

const DROP_COUNT = {
    spotting: 1,
    light: 2,
    medium: 3,
    heavy: 4,
};

function toMonthString(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    return `${date.getFullYear()}-${month}`;
}

export default function CyclePage() {
    const [month, setMonth] = useState(() => toHelsinkiDay().slice(0, 7));
    const [cycleData, setCycleData] = useState(null);
    const [selectedDate, setSelectedDate] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function loadCycle() {
            setIsLoading(true);
            setError("");
            setSelectedDate(null);

            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (sessionError || !data.session) {
                    setError("Please sign in again to see your cycle.");
                    return;
                }

                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/bleeding-logs?month=${month}`,
                    {
                        headers: {
                            Authorization: `Bearer ${data.session.access_token}`,
                        },
                    }
                );

                if (!response.ok) {
                    setError("We couldn't load your cycle just now.");
                    return;
                }

                setCycleData(await response.json());
            } catch {
                setError("Couldn't connect. Please try again in a moment.");
            } finally {
                setIsLoading(false);
            }
        }

        loadCycle();
    }, [month]);

    const entriesByDate = useMemo(() => {
        const map = new Map();
        (cycleData?.entries ?? []).forEach((entry) => {
            map.set(entry.logged_date.slice(0, 10), entry);
        });
        return map;
    }, [cycleData]);

    const calendarCells = useMemo(() => {
        const [year, monthNumber] = month.split("-").map(Number);
        const leadingBlanks = new Date(year, monthNumber - 1, 1).getDay();
        const daysInMonth = new Date(year, monthNumber, 0).getDate();

        const blanks = Array.from({ length: leadingBlanks }, (_, i) => ({
            key: `blank-${i}`,
            day: null,
        }));

        const days = Array.from({ length: daysInMonth }, (_, i) => {
            const day = i + 1;
            const dateString = `${month}-${String(day).padStart(2, "0")}`;
            return { key: dateString, day, dateString };
        });

        return [...blanks, ...days];
    }, [month]);

    function changeMonth(change) {
        const [year, monthNumber] = month.split("-").map(Number);
        setMonth(toMonthString(new Date(year, monthNumber - 1 + change, 1)));
    }

    const monthTitle = new Date(`${month}-01T12:00:00`).toLocaleDateString(
        "en-GB",
        { month: "long", year: "numeric" }
    );

    const selectedEntry = selectedDate ? entriesByDate.get(selectedDate) : null;

    return (
        <section className="cycle-page">
            <h1 className="cycle-title">Your cycle</h1>
            <p className="cycle-intro">
                A gentle look at your month, at your own pace.
            </p>

            <div className="cycle-month-nav">
                <button type="button" onClick={() => changeMonth(-1)}>
                    Previous
                </button>
                <span>{monthTitle}</span>
                <button type="button" onClick={() => changeMonth(1)}>
                    Next
                </button>
            </div>

            {isLoading && <p role="status">One moment…</p>}
            {error && <p role="alert">{error}</p>}

            {cycleData && !isLoading && (
                <>
                    <div className="cycle-summary">
                        <strong>{cycleData.bleedingDays}</strong>{" "}
                        {cycleData.bleedingDays === 1
                            ? "bleeding day"
                            : "bleeding days"}{" "}
                        this month
                    </div>

                    <div className="cycle-calendar">
                        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                            <span key={`${d}-${i}`} className="cycle-weekday">
                                {d}
                            </span>
                        ))}

                        {calendarCells.map((cell) => {
                            if (!cell.day) {
                                return <span key={cell.key} />;
                            }

                            const entry = entriesByDate.get(cell.dateString);
                            const level = entry?.bleeding_level;
                            const hasColor = level && level !== "none";

                            return (
                                <button
                                    key={cell.key}
                                    type="button"
                                    className={`cycle-day ${hasColor ? `flow-${level}` : ""
                                        } ${selectedDate === cell.dateString
                                            ? "cycle-day-selected"
                                            : ""
                                        }`}
                                    onClick={() => setSelectedDate(cell.dateString)}
                                    aria-label={`${cell.dateString}${level ? `, ${level}` : ""
                                        }`}
                                >
                                    <span className="cycle-day-number">{cell.day}</span>
                                    {hasColor && (
                                        <span className="cycle-drops" aria-hidden="true">
                                            {Array.from({ length: DROP_COUNT[level] }, (_, i) => (
                                                <Droplet key={i} size={9} className="cycle-drop-icon" />
                                            ))}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {selectedDate && (
                        <div className="cycle-detail">
                            <strong>{selectedDate}</strong>
                            {selectedEntry ? (
                                <>
                                    <p>Bleeding: {selectedEntry.bleeding_level}</p>
                                    {selectedEntry.cycle_note && (
                                        <p className="cycle-note">{selectedEntry.cycle_note}</p>
                                    )}
                                </>
                            ) : (
                                <p>Nothing noted for this day.</p>
                            )}
                        </div>
                    )}

                    <div className="cycle-breakdown">
                        <h2>Flow levels</h2>
                        {LEVELS.map((level) => (
                            <div key={level.value} className="cycle-breakdown-row">
                                <span
                                    className={`cycle-dot flow-${level.value}`}
                                />
                                <span>
                                    {level.label}{" "}
                                    <span className="cycle-drops cycle-drops-inline" aria-hidden="true">
                                        {Array.from({ length: DROP_COUNT[level.value] }, (_, i) => (
                                            <Droplet key={i} size={9} className="cycle-drop-icon" />
                                        ))}
                                    </span>
                                </span>
                                <strong>{cycleData.counts[level.value]}</strong>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </section>
    );
}