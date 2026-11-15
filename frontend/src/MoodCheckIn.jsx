import { useState } from "react";
import "./MoodCheckIn.css";

const MOODS = [
    { value: 1, label: "Not great" },
    { value: 2, label: "Low" },
    { value: 3, label: "Okay" },
    { value: 4, label: "Good" },
    { value: 5, label: "Great" },
];

export default function MoodCheckIn({onClose}) {
    const [mood, setMood] = useState(null);
    const [note, setNote] = useState("");
    const [saved, setSaved] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const response = await fetch(`${import.meta.env.VITE_API_URL}/mood-logs`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mood, note }),
        });
        console.log("status:", response.status);
        if (response.ok) {
            setSaved(true);
            setTimeout(() => {
                onClose();
            }, 1500);
        }
    };

    return (
        <section className="mood-checkin">
            <h2>Sabai mai?</h2>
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
                <textarea
                    placeholder="Anything you'd like to add? (optional)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                />
                <button onClick={handleSubmit} type="submit" disabled={mood === null}>
                    Save check-in
                </button>
            </form>
            {saved && <p>Thanks for checking in 💛.</p>}
        </section>
    );
}