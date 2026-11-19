import { useEffect, useState } from "react";
import { Droplet } from "lucide-react";
import { supabase } from "./supabaseClient";
import { MOODS, ENERGY } from "./components/todayEmoji";
import "./RecentCheckins.css";

const CYCLE_LABELS = {
    none: "None",
    spotting: "Spotting",
    light: "Light",
    medium: "Medium",
    heavy: "Heavy",
};

const DROP_COUNT = {
    spotting: 1,
    light: 2,
    medium: 3,
    heavy: 4,
};

function getLocalDateString(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${date.getFullYear()}-${month}-${day}`;
}

function formatDate(date) {
    const weekday = date.toLocaleDateString("en-GB", {
        weekday: "short",
    });

    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");

    return `${weekday} ${day}.${month}.${date.getFullYear()}`;
}

function Sticker({ item }) {
    return (
        <span className="sticker" aria-hidden="true">
            {item?.emoji ?? "—"}
        </span>
    );
}

export default function RecentCheckins({ totalGlasses }) {
    const [checkIn, setCheckIn] = useState(null);
    const [cycleEntry, setCycleEntry] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [retryKey, setRetryKey] = useState(0);

    const today = new Date();
    const todayKey = getLocalDateString(today);

    useEffect(() => {
        let ignore = false;
        const controller = new AbortController();

        async function loadToday() {
            setLoading(true);
            setError("");
            setCheckIn(null);
            setCycleEntry(null);

            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (sessionError || !data.session) {
                    throw new Error(
                        "Please sign in again to view today's summary."
                    );
                }

                if (ignore) return;

                const options = {
                    headers: {
                        Authorization: `Bearer ${data.session.access_token}`,
                    },
                    signal: controller.signal,
                };

                const month = todayKey.slice(0, 7);

                const [checkInResponse, cycleResponse] = await Promise.all([
                    fetch(
                        `${import.meta.env.VITE_API_URL}/check_ins`,
                        options
                    ),
                    fetch(
                        `${import.meta.env.VITE_API_URL}/bleeding-logs?month=${month}`,
                        options
                    ),
                ]);

                if (!checkInResponse.ok || !cycleResponse.ok) {
                    throw new Error(
                        "We couldn't load today's summary. Please try again."
                    );
                }

                const [checkIns, cycleData] = await Promise.all([
                    checkInResponse.json(),
                    cycleResponse.json(),
                ]);

                const todaysCheckIns = checkIns
                    .filter((entry) => {
                        const date = new Date(entry.created_at);

                        return getLocalDateString(date) === todayKey;
                    })
                    .sort(
                        (a, b) =>
                            new Date(b.created_at).getTime() -
                            new Date(a.created_at).getTime()
                    );

                const todaysCycleEntry = (cycleData.entries ?? []).find(
                    (entry) => entry.logged_date.slice(0, 10) === todayKey
                );

                if (!ignore) {
                    const latestCheckIn = todaysCheckIns[0] ?? null;
                    const latestMood = todaysCheckIns.find((entry) => entry.mood != null);
                    const latestEnergy = todaysCheckIns.find((entry) => entry.energy != null);
                    const latestNote = todaysCheckIns.find((entry) => entry.note?.trim());

                    setCheckIn(
                        latestCheckIn
                            ? {
                                ...latestCheckIn,
                                mood: latestMood?.mood ?? null,
                                energy: latestEnergy?.energy ?? null,
                                note: latestNote?.note ?? null,
                            }
                            : null
                    );
                    setCycleEntry(todaysCycleEntry ?? null);
                }
            } catch (err) {
                if (!ignore) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Couldn't connect. Please try again."
                    );
                }
            } finally {
                if (!ignore) {
                    setLoading(false);
                }
            }
        }

        loadToday();

        return () => {
            ignore = true;
            controller.abort();
        };
    }, [todayKey, retryKey]);

    const mood = MOODS[checkIn?.mood];
    const energy = ENERGY[checkIn?.energy];
    const cycleLevel = cycleEntry?.bleeding_level;
    const dropCount = DROP_COUNT[cycleLevel] ?? 0;

    return (
        <section
            className="dashboard-panel"
            aria-labelledby="recent-checkins-heading"
            aria-busy={loading}
        >
            <h2 id="recent-checkins-heading" className="recent-checkins-heading">A little about today</h2>

            <p className="today-date">
                <time dateTime={todayKey}>{formatDate(today)}</time>
            </p>

            {loading ? (
                <p role="status">Gathering today's check-in…</p>
            ) : error ? (
                <div>
                    <p role="alert">{error}</p>
                    <button
                        type="button"
                        onClick={() => setRetryKey((value) => value + 1)}
                    >
                        Try again
                    </button>
                </div>
            ) : (
                <>
                    {!checkIn && <p>No check-ins yet today.</p>}
                    <div className="today-content">
                        <div className="today-summary">
                            <ul className="today-list">
                                <li>
                                    <Sticker item={mood} />
                                    <span>Mood: {mood?.label ?? "Not logged"}</span>
                                </li>

                                <li>
                                    <Sticker item={energy} />
                                    <span>
                                        Energy: {energy?.label ?? "Not logged"}
                                    </span>
                                </li>

                                <li>
                                    <span className="sticker">
                                        <img
                                            src="/water-glass.png"
                                            alt=""
                                            className="today-water-image"
                                        />
                                    </span>

                                    <span>
                                        Water: {totalGlasses}{" "}
                                        {totalGlasses === 1 ? "glass" : "glasses"}
                                    </span>
                                </li>

                                <li>
                                    <span
                                        className="sticker today-cycle-drops"
                                        aria-hidden="true"
                                    >
                                        {dropCount > 0
                                            ? Array.from(
                                                { length: dropCount },
                                                (_, index) => (
                                                    <Droplet
                                                        key={index}
                                                        size={9}
                                                        className="cycle-drop-icon"
                                                    />
                                                )
                                            )
                                            : "—"}
                                    </span>

                                    <span>
                                        Cycle:{" "}
                                        {CYCLE_LABELS[cycleLevel] ?? "Not logged"}
                                    </span>
                                </li>
                            </ul>
                        </div>
                        <div className="today-notes">
                            {checkIn?.note?.trim() && (
                                <p className="today-note">
                                    Note: {checkIn.note}
                                </p>
                            )}

                            {cycleEntry?.cycle_note?.trim() && (
                                <p className="today-note">
                                    Cycle note: {cycleEntry.cycle_note}
                                </p>
                            )}
                        </div>
                    </div>
                </>
            )}

            <button
                type="button"
                className="today-refresh"
                disabled={loading}
                onClick={() => setRetryKey((value) => value + 1)}
            >
                Refresh summary
            </button>
        </section>
    );
}