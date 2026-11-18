import { useEffect, useState } from "react";
import { Link } from "react-router";
import { supabase } from "./supabaseClient";
import sunflowerBush from "./assets/sunflower-bush.svg";
import "./SupportPage.css";

const EXERCISES = [
    {
        id: "calm",
        name: "Calm breathing",
        description: "Breathe out a little longer than you breathe in.",
    },
    {
        id: "box",
        name: "Box breathing",
        description: "Like tracing a square: four steps, all the same length.",
    },
    {
        id: "grounding",
        name: "Grounding breath",
        description: "Follow the circle and let your breath slow down.",
    },
];

const QUOTE_CACHE_KEY = "sabaimai:daily-quote:v1";

const quoteDayFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Helsinki",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

function getQuoteDay() {
    return quoteDayFormatter.format(new Date());
}

function readTodaysQuote() {
    try {
        const cached = JSON.parse(localStorage.getItem(QUOTE_CACHE_KEY) ?? "null");

        return cached?.day === getQuoteDay() &&
            typeof cached.quote?.quote_text === "string"
            ? cached.quote
            : null;
    } catch {
        return null;
    }
}

export default function SupportPage() {
    const [quote, setQuote] = useState(readTodaysQuote);
    const [isLoading, setIsLoading] = useState(!quote);
    const [error, setError] = useState("");

    useEffect(() => {
        async function loadDailyQuote() {
            const cachedQuote = readTodaysQuote();

            if (cachedQuote) {
                setQuote(cachedQuote);
                setIsLoading(false);
                return;
            }

            const requestedDay = getQuoteDay();

            setIsLoading(true);
            setError("");

            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (sessionError || !data?.session) {
                    setError("Please sign in again to see today’s quote.");
                    return;
                }

                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/daily-quote`,
                    {
                        headers: {
                            Authorization: `Bearer ${data.session.access_token}`,
                        },
                    }
                );

                if (!response.ok) {
                    setError("We couldn’t load today’s quote just now.");
                    return;
                }

                const freshQuote = await response.json();
                setQuote(freshQuote);

                try {
                    localStorage.setItem(
                        QUOTE_CACHE_KEY,
                        JSON.stringify({ day: requestedDay, quote: freshQuote })
                    );
                } catch {
                    // The quote still displays if browser storage is unavailable.
                }
            } catch {
                setError("Couldn’t load today’s quote. Please try again in a moment.");
            } finally {
                setIsLoading(false);
            }
        }

        loadDailyQuote();
    }, []);
    return (
        <section className="support-page">
            <h1 className="support-title">Support</h1>
            <p className="support-intro">
                A little space to pause, breathe, and be kind to yourself.
            </p>

            <div className="daily-quote">
                <div className="daily-quote-text">
                    <p className="daily-quote-label">Today’s quote</p>

                    {isLoading && <p role="status">One moment…</p>}
                    {error && <p role="alert">{error}</p>}

                    {quote && (
                        <>
                            <blockquote>{quote.quote_text}</blockquote>
                            <p className="daily-quote-author">— {quote.quote_author}</p>
                        </>
                    )}
                </div>

                <img
                    src={sunflowerBush}
                    alt=""
                    aria-hidden="true"
                    className="daily-quote-decoration"
                />
            </div>

            <h2 className="support-section-title">Take a moment</h2>
            <div className="breathing-options">
                {EXERCISES.map((exercise) => (
                    <Link
                        key={exercise.id}
                        to={`/breathing/${exercise.id}`}
                        className="breathing-card"
                    >
                        <h3>{exercise.name}</h3>
                        <p>{exercise.description}</p>
                        <span className="breathing-card-action">Start</span>
                    </Link>
                ))}
            </div>
        </section>
    );
}