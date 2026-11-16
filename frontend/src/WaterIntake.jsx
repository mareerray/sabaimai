import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import "./WaterIntake.css";

export default function WaterIntake() {
    const [totalGlasses, setTotalGlasses] = useState(0);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let ignore = false;

        async function loadTodayTotal() {
            try {
                const { data, error: sessionError } =
                    await supabase.auth.getSession();

                if (sessionError || !data.session) {
                    return;
                }

                const response = await fetch(
                    `${import.meta.env.VITE_API_URL}/water-logs/today`,
                    {
                        headers: {
                            Authorization: `Bearer ${data.session.access_token}`,
                        },
                    }
                );

                if (!response.ok) {
                    return;
                }

                const result = await response.json();

                if (!ignore) {
                    setTotalGlasses(result.total_glasses);
                }
            } catch {
                if (!ignore) {
                    setError("We couldn't load today's water total.");
                }
            }
        }

        loadTodayTotal();

        return () => {
            ignore = true;
        };
    }, []);

    async function addGlass() {
        setError("");
        setIsSaving(true);

        try {
            const { data, error: sessionError } =
                await supabase.auth.getSession();

            if (sessionError || !data.session) {
                setError("Please sign in again.");
                return;
            }

            const response = await fetch(
                `${import.meta.env.VITE_API_URL}/water-logs`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${data.session.access_token}`,
                    },
                    body: JSON.stringify({ amount_glasses: 1 }),
                }
            );

            if (!response.ok) {
                setError("We couldn't add your water just now.");
                return;
            }

            setTotalGlasses((current) => current + 1);
        } catch {
            setError("Couldn't connect. Please try again.");
        } finally {
            setIsSaving(false);
        }
    }

    async function removeGlass() {
        if (isSaving || totalGlasses <= 0) return;

        setError("");
        setIsSaving(true);

        try {
            const { data, error: sessionError } =
                await supabase.auth.getSession();

            if (sessionError || !data.session) {
                setError("Please sign in again.");
                return;
            }

            const response = await fetch(
                `${import.meta.env.VITE_API_URL}/water-logs/latest`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${data.session.access_token}`,
                    },
                }
            );

            if (!response.ok) {
                setError("We couldn't remove a glass just now.");
                return;
            }

            setTotalGlasses((current) => Math.max(0, current - 1));
        } catch {
            setError(
                "Couldn't confirm the change. Please refresh before trying again."
            );
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <section className="water-intake">
            <h2 className="water-intake-heading">Water intake today : {totalGlasses} {totalGlasses === 1 ? "glass" : "glasses"} </h2>            
            <p className="water-hint">
                Each glass is 250 mL. Other drinks count towards hydration too.
            </p>
            <div className="water-glasses" aria-label={`${totalGlasses} glasses of water today`}>
                {Array.from({ length: 8 }).map((_, index) => (
                    <img
                        key={index}
                        src="/water-glass.png"
                        alt=""
                        className={`water-glass-image ${index < totalGlasses ? "is-filled" : ""
                            }`}
                    />
                ))}
            </div>



            <div
                className="water-controls"
                role="group"
                aria-label="Adjust today's water intake"
                aria-busy={isSaving}
            >
                <button
                    type="button"
                    className="water-adjust-button"
                    onClick={addGlass}
                    disabled={isSaving}
                    aria-label="Add one glass of water, 250 millilitres"
                >
                    +
                </button>

                <img
                    src="/water-glass.png"
                    alt=""
                    className="water-control-image"
                />

                <button
                    type="button"
                    className="water-adjust-button"
                    onClick={removeGlass}
                    disabled={isSaving || totalGlasses <= 0}
                    aria-label="Remove the most recent glass of water today"
                >
                    −
                </button>
            </div>
            <p className="water-hint" role="status">
                {isSaving
                    ? "Saving…"
                    : "Tap + to add a glass, or − to remove one."}
            </p>
 
            {error && <p role="alert">{error}</p>}
        </section>
    );
}