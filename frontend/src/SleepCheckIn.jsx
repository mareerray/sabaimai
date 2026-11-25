import { useState } from "react";
import { supabase } from "./supabaseClient";
import { addDays, toLocalDay } from "./components/sleepFormat";
import "./SleepCheckIn.css";

const HOUR_OPTIONS = Array.from({ length: 13 }, (_, i) => i); // 0–12
const MINUTE_OPTIONS = Array.from({ length: 12 }, (_, i) => i * 5); // 0, 5, … 55

export default function SleepCheckIn({ onSaved }) {
    const today = toLocalDay(new Date());
    const [bedtimeDate, setBedtimeDate] = useState(addDays(today, -1));
    const [hours, setHours] = useState(7);
    const [minutes, setMinutes] = useState(0);
    const [quality, setQuality] = useState(null);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");

    const totalMinutes = hours * 60 + minutes;

    async function handleSubmit(event) {
        event.preventDefault();
        
        setSaving(true);
        setMessage("");
        try {
            const { data, error: sessionError } = await supabase.auth.getSession();
            if (sessionError || !data.session) {
                throw new Error("Please sign in again to save your sleep.");
            }

            const response = await fetch(
                `${import.meta.env.VITE_API_URL}/sleep-logs`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${data.session.access_token}`,
                    },
                    body: JSON.stringify({
                        bedtime_date: bedtimeDate,
                        duration_minutes: totalMinutes,
                        quality,
                    }),
                }
            );
            if (!response.ok) throw new Error();

            setMessage("Saved. Thank you for sharing.");
            onSaved?.();
        } catch (err) {
            setMessage(
                err instanceof Error && err.message
                    ? err.message
                    : "We couldn't save that just now. Would you like to try again?"
            );
        } finally {
            setSaving(false);
        }
    }

    return (
        <form
            className="dashboard-panel sleep-form"
            onSubmit={handleSubmit}
            aria-labelledby="sleep-form-heading"
        >
            <h2 id="sleep-form-heading">How did you sleep?</h2>

            <label className="sleep-field">
                Night you went to bed
                <input
                    type="date"
                    value={bedtimeDate}
                    max={today}
                    onChange={(e) => setBedtimeDate(e.target.value)}
                    required
                />
            </label>

            <div className="sleep-duration">
                <label className="sleep-field">
                    Hours
                    <select
                        value={hours}
                        onChange={(e) => setHours(Number(e.target.value))}
                    >
                        {HOUR_OPTIONS.map((h) => (
                            <option key={h} value={h}>
                                {h} h
                            </option>
                        ))}
                    </select>
                </label>

                <label className="sleep-field">
                    Minutes
                    <select
                        value={minutes}
                        onChange={(e) => setMinutes(Number(e.target.value))}
                    >
                        {MINUTE_OPTIONS.map((m) => (
                            <option key={m} value={m}>
                                {m} min
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            <fieldset className="sleep-quality">
                <legend>How restful was it? (optional)</legend>
                <div className="sleep-quality-buttons">
                    {[1, 2, 3, 4, 5].map((n) => (
                        <button
                            key={n}
                            type="button"
                            aria-pressed={quality === n}
                            aria-label={`Rest level ${n} of 5`}
                            onClick={() => setQuality(quality === n ? null : n)}
                        >
                            {n}
                        </button>
                    ))}
                </div>
            </fieldset>

            <button
                type="submit"
                className="sleep-save"
                disabled={saving || totalMinutes === 0}
            >
                {saving ? "Saving…" : "Save sleep"}
            </button>

            {message && <p role="status">{message}</p>}
        </form>
    );
}