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

const BLEEDING_LEVELS = [
    { value: "none", label: "None" },
    { value: "spotting", label: "Spotting" },
    { value: "light", label: "Light" },
    { value: "medium", label: "Medium" },
    { value: "heavy", label: "Heavy" },
];

function getLocalDateString() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}

export default function MoodCheckIn({ onClose }) {
    const [mood, setMood] = useState(null);
    const [energy, setEnergy] = useState(null);
    const [note, setNote] = useState("");
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [bleeding, setBleeding] = useState(null);
    const [cycleNote, setCycleNote] = useState("");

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

            if (bleeding) {
                const cycleResponse = await fetch(
                    `${import.meta.env.VITE_API_URL}/bleeding-logs`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${data.session.access_token}`,
                        },
                        body: JSON.stringify({
                            bleeding_level: bleeding,
                            cycle_note: cycleNote.trim() || null,
                            logged_date: getLocalDateString(),
                        }),
                    }
                );

                if (!cycleResponse.ok) {
                    setError("We couldn't save your cycle note. Please try again.");
                    return;
                }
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
            setBleeding(null);
            setCycleNote("");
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
                <h2 className="bleeding-heading">Bleeding today?</h2>
                <p className="bleeding-text">Would you like to note your bleeding today?</p>
                <div className="bleeding-options">
                    {BLEEDING_LEVELS.map((level) => (
                        <button
                            key={level.value}
                            type="button"
                            className={`bleeding-button ${bleeding === level.value ? "bleeding-button-selected" : ""
                                }`}
                            onClick={() =>
                                setBleeding(bleeding === level.value ? null : level.value)
                            }
                        >
                            {level.label}
                        </button>
                    ))}
                </div>

                {bleeding && bleeding !== "none" && (
                    <textarea
                        placeholder="Anything you'd like to remember about your cycle today? (optional)"
                        value={cycleNote}
                        onChange={(e) => setCycleNote(e.target.value)}
                    />
                )}

                <button type="submit" disabled={mood === null || isSaving || saved}>
                    {isSaving ? "Saving…" : saved ? "Saved" : "Save check-in"}
                </button>
            </form>
            {saved && <p>Thanks for checking in 💛.</p>}
            {error && <p role="alert">{error}</p>}
        </section>

    );
}