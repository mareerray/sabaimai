import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import SleepCheckIn from "./SleepCheckIn";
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

const SEVERITIES = [
    { value: 0, label: "None", icon: "○" },
    { value: 1, label: "Mild", icon: "▂" },
    { value: 2, label: "Moderate", icon: "▅" },
    { value: 3, label: "Severe", icon: "▇" },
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
    const [bleeding, setBleeding] = useState(null);
    const [note, setNote] = useState("");
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [cycleNote, setCycleNote] = useState("");

    const [library, setLibrary] = useState([]);
    const [loadingSymptoms, setLoadingSymptoms] = useState(true);
    const [symptomError, setSymptomError] = useState("");
    const [draftIds, setDraftIds] = useState(null);
    const [savingPreferences, setSavingPreferences] = useState(false);
    const [ratings, setRatings] = useState({});

    useEffect(() => {
        let ignore = false;

        async function loadSymptoms() {
            try {
                const { data, error } = await supabase.auth.getSession();
                if (error || !data.session) throw new Error();

                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/symptoms`,
                    {
                        headers: {
                            Authorization: `Bearer ${data.session.access_token}`,
                        },
                    }
                );

                if (!response.ok) throw new Error();

                const rows = await response.json();
                if (!ignore) setLibrary(rows);
            } catch {
                if (!ignore) {
                    setSymptomError(
                        "We couldn't load your symptoms. You can still save a check-in."
                    );
                }
            } finally {
                if (!ignore) setLoadingSymptoms(false);
            }
        }

        loadSymptoms();

        return () => {
            ignore = true;
        };
    }, []);

    const trackedSymptoms = library.filter((symptom) => symptom.tracked);
    const categories = [...new Set(library.map((symptom) => symptom.category))];

    async function saveTrackedSymptoms() {
        if (draftIds === null || savingPreferences) return;

        setSavingPreferences(true);
        setSymptomError("");

        try {
            const { data, error } = await supabase.auth.getSession();
            if (error || !data.session) throw new Error();

            const response = await fetch(
                `${import.meta.env.VITE_API_URL}/symptoms/tracked`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${data.session.access_token}`,
                    },
                    body: JSON.stringify({ symptom_ids: draftIds }),
                }
            );

            if (!response.ok) throw new Error();

            const selectedIds = new Set(draftIds);
            setLibrary((current) =>
                current.map((symptom) => ({
                    ...symptom,
                    tracked: selectedIds.has(symptom.id),
                }))
            );
            setRatings((current) =>
                Object.fromEntries(
                    Object.entries(current).filter(([id]) => selectedIds.has(id))
                )
            );
            setDraftIds(null);
        } catch {
            setSymptomError("We couldn't save your symptom choices. Please try again.");
        } finally {
            setSavingPreferences(false);
        }
    }

    function toggleSeverity(symptomId, value) {
        setRatings((current) => {
            const next = { ...current };

            if (next[symptomId] === value) {
                delete next[symptomId];
            } else {
                next[symptomId] = value;
            }

            return next;
        });
    }

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (isSaving || saved) return;

        const hasAnything =
            mood !== null ||
            energy !== null ||
            bleeding !== null ||
            note.trim() !== "" ||
            cycleNote.trim() !== "" ||
            Object.keys(ratings).length > 0;

        if (!hasAnything) {
            setError("Would you like to add something before saving?");
            return;
        }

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
                    body: JSON.stringify({
                        mood,
                        energy,
                        note,
                        symptoms: Object.entries(ratings).map(([symptom_id, severity]) => ({
                            symptom_id,
                            severity,
                        })),
                    }),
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
            
            <h2 className="mood-heading checkin-title">Sabai mai?</h2>
            <form onSubmit={handleSubmit}>
                {/* ========= Mood selection =========== */}
                <div className="mood-buttons">
                    {MOODS.map((m) => {
                        const isSelected = mood === m.value;
                        return (
                            <button
                                key={m.value}
                                type="button"
                                className={isSelected ? "selected" : ""}
                                aria-pressed={isSelected}
                                onClick={() => setMood(isSelected ? null : m.value)}

                            >
                                {m.label}
                            </button>
                        );
                    })}
                </div>

                {/* ========= Energy selection =========== */}
                <h2 className="energy-heading checkin-title">Energy</h2>
                <p className="energy-text">Would you like to note your energy today?</p>
                <p className="energy-hint">
                    1 = very low energy · 5 = very high energy
                </p>
                <div className="energy-options">
                    {[1, 2, 3, 4, 5].map((value) => {
                        const isSelected = energy === value;
                        return (
                            <button
                                key={value}
                                type="button"
                                className={`energy-button ${isSelected ? "energy-button-selected" : ""}`}
                                aria-pressed={isSelected}
                                onClick={() => setEnergy(isSelected ? null : value)}
                            >
                                {value}
                            </button>
                        );
                    })}
                </div>

                {/* ========= Symptom selection =========== */}
                <section className="checkin-symptoms" aria-labelledby="symptoms-heading">
                    <h2 id="symptoms-heading" className="checkin-title">Symptoms</h2>
                    <p>
                        {trackedSymptoms.length > 0
                            ? "Would you like to record any symptoms? (Optional)"
                            : "Which symptoms would you like to keep track of? (Optional)"}
                    </p>

                    {loadingSymptoms && <p role="status">Loading your symptoms…</p>}
                    {symptomError && <p role="alert">{symptomError}</p>}

                    {draftIds !== null ? (
                        <fieldset disabled={savingPreferences || isSaving || saved}>
                            <legend>Choose symptoms to track</legend>
                            {categories.map((category) => (
                                <details key={category}>
                                    <summary>{category}</summary>
                                    {library
                                        .filter((symptom) => symptom.category === category)
                                        .map((symptom) => (
                                            <label className="symptom-choice" key={symptom.id}>
                                                <input
                                                    type="checkbox"
                                                    checked={draftIds.includes(symptom.id)}
                                                    onChange={() =>
                                                        setDraftIds((current) =>
                                                            current.includes(symptom.id)
                                                                ? current.filter((id) => id !== symptom.id)
                                                                : [...current, symptom.id]
                                                        )
                                                    }
                                                />
                                                {symptom.label}
                                            </label>
                                        ))}
                                </details>
                            ))}

                            <button type="button" className="manage-symptoms-button" onClick={saveTrackedSymptoms}>
                                {savingPreferences ? "Saving choices…" : "Save choices"}
                            </button>
                            <button type="button" className="manage-symptoms-button" onClick={() => setDraftIds(null)}>
                                Cancel
                            </button>
                        </fieldset>
                    ) : (
                        <>
                            {trackedSymptoms.length > 0 && (
                                <ul className="symptom-scale" aria-label="Severity scale">
                                    {SEVERITIES.map(({ value, label, icon }) => (
                                        <li key={value}>
                                            <span aria-hidden="true">{icon}</span> {label}
                                        </li>
                                    ))}
                                </ul>
                            )}

                            {trackedSymptoms.map((symptom) => (
                                <div className="symptom-row" key={symptom.id}>
                                    <span className="symptom-name">{symptom.label}</span>

                                    <div className="symptom-severity-options">
                                        {SEVERITIES.map(({ value, label, icon }) => (
                                            <button
                                                key={value}
                                                type="button"
                                                disabled={isSaving || saved}
                                                aria-label={`${symptom.label}: ${label}`}
                                                aria-pressed={ratings[symptom.id] === value}
                                                onClick={() => toggleSeverity(symptom.id, value)}
                                            >
                                                <span aria-hidden="true">{icon}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}

                            {!loadingSymptoms && library.length > 0 && (
                                <button
                                    type="button"
                                    className="manage-symptoms-button"
                                    disabled={isSaving || saved}
                                    onClick={() => {
                                        setSymptomError("");
                                        setDraftIds(trackedSymptoms.map((symptom) => symptom.id));
                                    }}
                                >
                                    {/* ========= Manage symptoms =========== */}
                                    {trackedSymptoms.length > 0 ? "Manage symptoms" : "Choose symptoms"}
                                </button>
                            )}
                        </>
                    )}
                </section>

                {/* ========= Notes =========== */}
                <textarea
                    placeholder="Anything you'd like to add? (optional)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                />

                {/* ========= Bleeding selection =========== */}
                <h2 className="bleeding-heading checkin-title">Bleeding today?</h2>
                <p className="bleeding-text">Would you like to note your bleeding today?</p>

                <div className="bleeding-options">
                    {BLEEDING_LEVELS.map((level) => {
                        const isSelected = bleeding === level.value;
                        return (
                            <button
                                key={level.value}
                                type="button"
                                className={`bleeding-button ${isSelected ? "bleeding-button-selected" : ""}`}
                                aria-pressed={isSelected}
                                onClick={() =>
                                    setBleeding(isSelected ? null : level.value)
                                }
                            >
                                {level.label}
                            </button>
                        );
                    })}
                </div>
                {/* ========= Cycle notes =========== */}
                {bleeding && bleeding !== "none" && (
                    <textarea
                        placeholder="Anything you'd like to remember about your cycle today? (optional)"
                        value={cycleNote}
                        onChange={(e) => setCycleNote(e.target.value)}
                    />
                )}

                <button type="submit" disabled={isSaving || saved}>
                    {isSaving ? "Saving…" : saved ? "Saved" : "Save check-in"}
                </button>
            </form>

            <SleepCheckIn onSaved={() => setTimeout(onClose, 1500)} />

            {/* ========= Success and Error Messages =========== */}
            {saved && <p>Thanks for checking in 💛.</p>}
            {error && <p role="alert">{error}</p>}
        </section>

    );
}