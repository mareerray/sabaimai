import { useState } from "react";
import { supabase } from "./supabaseClient";
import "./MoodCheckIn.css";

const MOODS = [
    { value: 1, label: "Not great" },
    { value: 2, label: "Low" },
    { value: 3, label: "Okay" },
    { value: 4, label: "Good" },
    { value: 5, label: "Great" },
];

export default function MoodCheckIn({ onClose }) {
    const [mood, setMood] = useState(null);
    const [energy, setEnergy] = useState(null);
    const [note, setNote] = useState("");
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (mood === null || isSaving || saved) return;

        setError("");
        setIsSaving(true);

        try {
            const { data, error: sessionError } =
                await supabase.auth.getSession();

            if (sessionError || !data.session) {
                setError("Please sign in again before saving.");
                return;
            }

            const response = await fetch(
                `${import.meta.env.VITE_API_URL}/check_ins`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${data.session.access_token}`,
                    },
                    body: JSON.stringify({ mood, energy, note }),
                }
            );

            if (!response.ok) {
                setError(
                    response.status === 401
                        ? "Your session has expired. Please sign in again."
                        : "We couldn't save your check-in. Please try again."
                );
                return;
            }

            setSaved(true);
            setMood(null);
            setEnergy(null);
            setNote("");
            setTimeout(() => onClose(), 1500);
        } catch {
            setError("Couldn't connect. Your check-in hasn't been confirmed saved.");
        } finally {
            setIsSaving(false);
        }
    };
    return (
        <section className="mood-checkin">
            <h2 className="mood-heading">Sabai mai?</h2>
            <form onSubmit={handleSubmit}>
                <div className="mood-buttons">
                    {MOODS.map((m) => (
                        <button
                            key={m.value}
                            type="button"
                            onClick={() => setMood(m.value)}
                            className={mood === m.value ? "selected" : ""}
                        >
                            {m.label}
                        </button>
                    ))}
                </div>
                <h2 className="energy-heading">Energy</h2>
                <p className="energy-text">Would you like to note your energy today?</p>
                <p className="energy-hint">
                    1 = very low energy · 5 = very high energy
                </p>
                <div className="energy-options">
                    {[1, 2, 3, 4, 5].map((value) => (
                        <button
                            key={value}
                            type="button"
                            className={`energy-button ${energy === value ? "energy-button-selected" : ""
                                }`}
                            onClick={() => setEnergy(value)}
                        >
                            {value}
                        </button>
                    ))}
                </div>
                <textarea
                    placeholder="Anything you'd like to add? (optional)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                />
                <button type="submit" disabled={mood === null || isSaving || saved}>
                    {isSaving ? "Saving…" : saved ? "Saved" : "Save check-in"}
                </button>
            </form>
            {saved && <p>Thanks for checking in 💛.</p>}
            {error && <p role="alert">{error}</p>}
        </section>

    );
}