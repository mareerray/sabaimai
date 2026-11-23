import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import "./WaterShelf.css";

const todayFormatter = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Europe/Helsinki",
});

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
});

const detailFormatter = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
});

function getTodayKey() {
    const parts = todayFormatter.formatToParts(new Date());
    const get = (type) =>
        parts.find((part) => part.type === type).value;

    return `${get("year")}-${get("month")}-${get("day")}`;
}

function getMonthDays(month) {
    const [year, monthNumber] = month.split("-").map(Number);
    const count = new Date(
        Date.UTC(year, monthNumber, 0)
    ).getUTCDate();

    return Array.from({ length: count }, (_, index) => {
        const day = index + 1;

        return {
            day,
            key: `${month}-${String(day).padStart(2, "0")}`,
        };
    });
}

function formatDay(dayKey) {
    return detailFormatter.format(
        new Date(`${dayKey}T12:00:00Z`)
    );
}

function describeDay(dayKey, total, today) {
    const label = formatDay(dayKey);

    if (dayKey > today) {
        return `${label} · Future date`;
    }

    if (total === undefined) {
        return `${label} · No water logged`;
    }

    return `${label} · ${total} ${
        total === 1 ? "glass" : "glasses"
    } logged`;
}

export default function WaterShelf({ month }) {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryKey, setRetryKey] = useState(0);
    const [selectedDay, setSelectedDay] = useState(null);

    useEffect(() => {
        let ignore = false;
        const controller = new AbortController();

        async function loadWater() {
            setLoading(true);
            setError("");
            setLogs([]);
            setSelectedDay(null);

            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (sessionError || !data.session) {
                    throw new Error(
                        "Please sign in again to view your water history."
                    );
                }

                const baseUrl =
                    import.meta.env.VITE_API_URL.replace(/\/$/, "");

                const response = await fetch(
                    `${baseUrl}/water-logs?month=${encodeURIComponent(month)}`,
                    {
                        headers: {
                            Authorization:
                                `Bearer ${data.session.access_token}`,
                        },
                        signal: controller.signal,
                    }
                );

                if (!response.ok) {
                    throw new Error(
                        "We couldn't load your water history just now."
                    );
                }

                const rows = await response.json();

                if (!ignore) {
                    setLogs(rows);
                }
            } catch (err) {
                if (!ignore && err.name !== "AbortError") {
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

        loadWater();

        return () => {
            ignore = true;
            controller.abort();
        };
    }, [month, retryKey]);

    const monthLabel = monthFormatter.format(
        new Date(`${month}-01T12:00:00Z`)
    );

    const today = getTodayKey();
    const days = getMonthDays(month);

    const totals = Object.fromEntries(
        logs.map((log) => [
            log.logged_date,
            Number(log.total_glasses),
        ])
    );

    const shelves = [];

    for (let index = 0; index < days.length; index += 7) {
        shelves.push(days.slice(index, index + 7));
    }

    const detail = selectedDay
        ? describeDay(selectedDay, totals[selectedDay], today)
        : "Choose a glass to see the day's details.";

    return (
        <section
            className="dashboard-panel dashboard-panel-wide water-shelf-panel"
            aria-labelledby="water-shelf-heading"
        >
            <header className="water-shelf-header">
                <h2 id="water-shelf-heading">
                    Your water moments
                    <span className="water-shelf-month">{monthLabel}</span>
                </h2>
                <p>A little record of the glasses you logged.</p>
            </header>

            {loading ? (
                <p role="status">Gathering your water moments…</p>
            ) : error ? (
                <div>
                    <p role="alert">{error}</p>
                    <button
                        type="button"
                        className="water-shelf-retry"
                        onClick={() => setRetryKey((value) => value + 1)}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <>
                    <p className="water-shelf-caption">
                        Glasses logged each day
                    </p>

                    <div className="water-shelf-collection">
                        {shelves.map((shelf) => (
                            <div
                                className="water-shelf-row"
                                key={shelf[0].key}
                            >
                                {shelf.map(({ day, key }) => {
                                    const total = totals[key];
                                    const isFuture = key > today;
                                    const hasLog =
                                        total !== undefined && !isFuture;
                                    const isToday = key === today;

                                    // A fixed visual scale, not a daily goal.
                                    const fill = hasLog
                                        ? Math.min(total / 12, 1) * 100
                                        : 0;

                                    const label = describeDay(
                                        key,
                                        total,
                                        today
                                    );

                                    return (
                                        <button
                                            key={key}
                                            type="button"
                                            className={[
                                                "water-shelf-day",
                                                hasLog ? "has-log" : "",
                                                isToday ? "is-today" : "",
                                                isFuture ? "is-future" : "",
                                            ]
                                                .filter(Boolean)
                                                .join(" ")}
                                            disabled={isFuture}
                                            aria-label={label}
                                            aria-pressed={
                                                !isFuture
                                                    ? selectedDay === key
                                                    : undefined
                                            }
                                            aria-current={
                                                isToday ? "date" : undefined
                                            }
                                            onClick={() =>
                                                setSelectedDay(key)
                                            }
                                        >
                                            <span className="water-shelf-date">
                                                {day}
                                            </span>

                                            {!isFuture ? (
                                                <span
                                                    className="water-shelf-glass"
                                                    aria-hidden="true"
                                                >
                                                    <span
                                                        className="water-shelf-fill"
                                                        style={{
                                                            height: `${fill}%`,
                                                        }}
                                                    />
                                                    <span className="water-shelf-count">
                                                        {hasLog ? total : "–"}
                                                    </span>
                                                </span>
                                            ) : (
                                                <span
                                                    className="water-shelf-placeholder"
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        ))}
                    </div>

                    <p
                        className="water-shelf-detail"
                        role="status"
                        aria-live="polite"
                        aria-atomic="true"
                    >
                        {detail}
                    </p>

                    <p className="water-shelf-note">
                        A dash means no water was logged, not that none
                        was drunk. Water levels use the same visual
                        scale each month, not a daily target. Counts
                        above 12 still show their exact number.
                    </p>
                </>
            )}
        </section>
    );
}