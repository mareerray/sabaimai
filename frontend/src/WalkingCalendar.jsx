import { useEffect, useId, useState } from "react";
import { GiRunningShoe } from "react-icons/gi";
import { supabase } from "./supabaseClient";
import { toHelsinkiDay } from "./components/helsinkiTime";
import "./WalkingCalendar.css";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function toDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function formatDate(dateKey) {
    const [year, month, day] = dateKey.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

export default function WalkingCalendar({ month: historyMonth }) {
    const headingId = useId();
    const detailsId = useId();

    const [visibleMonth, setVisibleMonth] = useState(
        () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    );
    const [selectedDate, setSelectedDate] = useState(
        () => toHelsinkiDay()
    );

    const [walks, setWalks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [restricted, setRestricted] = useState(false);
    const [retryKey, setRetryKey] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        async function loadWalks() {
            setLoading(true);
            setError("");
            setRestricted(false);
            setWalks([]);

            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (controller.signal.aborted) return;

                if (sessionError || !data.session) {
                    throw new Error(
                        "Please sign in again to view your walks."
                    );
                }

                const apiUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, "");

                if (!apiUrl) {
                    throw new Error("The walking connection isn't configured.");
                }

                const response = await fetch(`${apiUrl}/walking`, {
                    headers: {
                        Authorization: `Bearer ${data.session.access_token}`,
                    },
                    signal: controller.signal,
                    cache: "no-store",
                });

                if (response.status === 403) {
                    setRestricted(true);
                    return;
                }

                if (response.status === 401) {
                    throw new Error(
                        "Please sign in again to view your walks."
                    );
                }

                if (!response.ok) {
                    throw new Error(
                        "Your walks aren't available right now. Please try again."
                    );
                }

                const result = await response.json();

                if (!Array.isArray(result.walks)) {
                    throw new Error("Walking data could not be read.");
                }

                if (!controller.signal.aborted) {
                    setWalks(result.walks);
                }
            } catch (err) {
                if (!controller.signal.aborted) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "We couldn't connect just now."
                    );
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadWalks();

        return () => controller.abort();
    }, [retryKey]);

    const displayedMonth = historyMonth
        ? new Date(
            Number(historyMonth.slice(0, 4)),
            Number(historyMonth.slice(5, 7)) - 1,
            1
        )
        : visibleMonth;

    const year = displayedMonth.getFullYear();
    const month = displayedMonth.getMonth();

    const displayedMonthKey = toDateKey(displayedMonth).slice(0, 7);

    const activeDate = selectedDate.startsWith(`${displayedMonthKey}-`)
        ? selectedDate
        : `${displayedMonthKey}-01`;
    const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cellCount = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;

    const today = toHelsinkiDay();
    const monthLabel = displayedMonth.toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
    });

    const walksByDate = new Map();

    for (const walk of walks) {
        const entries = walksByDate.get(walk.walk_date) ?? [];
        entries.push(walk);
        walksByDate.set(walk.walk_date, entries);
    }

    const selectedWalks = walksByDate.get(activeDate) ?? [];

    function changeMonth(direction) {
        const nextMonth = new Date(year, month + direction, 1);

        setVisibleMonth(nextMonth);
        setSelectedDate(toDateKey(nextMonth));
    }

    if (restricted) return null;

    return (
        <section
            className="dashboard-panel dashboard-panel-wide walking-calendar"
            aria-labelledby={headingId}
        >
            <header className="walking-calendar-header">
                <h2 id={headingId}>Your walks</h2>
                <p>A little space for the walks you've recorded in Tulenkki.</p>
            </header>

            {loading ? (
                <p role="status">Loading your walks…</p>
            ) : error ? (
                <div>
                    <p role="alert">{error}</p>
                    <button
                        type="button"
                        className="walking-calendar-retry"
                        onClick={() => setRetryKey((value) => value + 1)}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <>
                    <div className="walking-calendar-navigation">
                        {!historyMonth && (
                            <button
                                type="button"
                                onClick={() => changeMonth(-1)}
                                aria-label="Previous month"
                            >
                                ‹
                            </button>
                        )}

                        <h3 aria-live="polite">{monthLabel}</h3>

                        {!historyMonth && (
                            <button
                                type="button"
                                onClick={() => changeMonth(1)}
                                aria-label="Next month"
                            >
                                ›
                            </button>
                        )}
                    </div>

                    <div className="walking-calendar-grid">
                        {WEEKDAYS.map((day) => (
                            <span
                                className="walking-calendar-weekday"
                                key={day}
                                aria-hidden="true"
                            >
                                {day}
                            </span>
                        ))}

                        {Array.from({ length: cellCount }, (_, index) => {
                            const day = index - firstDayOffset + 1;

                            if (day < 1 || day > daysInMonth) {
                                return (
                                    <span
                                        key={`empty-${index}`}
                                        aria-hidden="true"
                                    />
                                );
                            }

                            const dateKey = toDateKey(
                                new Date(year, month, day)
                            );
                            const count =
                                walksByDate.get(dateKey)?.length ?? 0;

                            return (
                                <button
                                    key={dateKey}
                                    type="button"
                                    className="walking-calendar-day"
                                    onClick={() => setSelectedDate(dateKey)}
                                    aria-pressed={activeDate === dateKey}
                                    aria-current={
                                        dateKey === today ? "date" : undefined
                                    }
                                    aria-label={`${formatDate(dateKey)}, ${count} ${count === 1 ? "walk" : "walks"
                                        }`}
                                >
                                    <span>{day}</span>

                                    {count > 0 && (
                                        <GiRunningShoe
                                            className="walking-calendar-icon"
                                            aria-hidden="true"
                                        />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <p className="walking-calendar-legend">
                        <GiRunningShoe aria-hidden="true" />
                        Walk recorded
                    </p>

                    <section
                        className="walking-calendar-details"
                        aria-labelledby={detailsId}
                    >
                        <h3 id={detailsId}>{formatDate(activeDate)}</h3>

                        {selectedWalks.length === 0 ? (
                            <p>No walks recorded for this day.</p>
                        ) : (
                            <ul>
                                {selectedWalks.map((walk) => (
                                    <li key={walk.id}>
                                        {walk.minutes} min
                                        {walk.distance_km != null &&
                                            ` · ${walk.distance_km} km`}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </>
            )}
        </section>
    );
}