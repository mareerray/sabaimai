import { useEffect, useState, useMemo } from "react";
import { Link, Navigate, useParams } from "react-router";
import "./BreathingPage.css";

const EXERCISES = {
    calm: {
        name: "Calm breathing",
        description: "A slow, settling rhythm. Breathe out longer than you breathe in.",
        phases: [
            { label: "Breathe in", seconds: 4, scale: 1 },
            { label: "Breathe out", seconds: 6, scale: 0.6 },
        ],
    },
    box: {
        name: "Box breathing",
        description: "Four even steps: in, hold, out, hold.",
        phases: [
            { label: "Breathe in", seconds: 4, scale: 1 },
            { label: "Hold", seconds: 4, scale: 1 },
            { label: "Breathe out", seconds: 4, scale: 0.6 },
            { label: "Hold", seconds: 4, scale: 0.6 },
        ],
    },
    grounding: {
        name: "Grounding breath",
        description: "Follow the circle and let your breath slow down.",
        phases: [
            { label: "Breathe in", seconds: 4, scale: 1 },
            { label: "Hold gently", seconds: 2, scale: 1 },
            { label: "Breathe out", seconds: 6, scale: 0.6 },
            { label: "Rest", seconds: 2, scale: 0.6 },
        ],
    },
};

function BreathingSession({ exercise }) {
    const [isRunning, setIsRunning] = useState(false);
    const [phaseIndex, setPhaseIndex] = useState(0);
    const [secondsLeft, setSecondsLeft] = useState(0);
    const [rounds, setRounds] = useState(0);
    const [useVibration, setUseVibration] = useState(false);
    const [pace, setPace] = useState(1);

    const phases = useMemo(
        () =>
            exercise.phases.map((p) => ({
                ...p,
                seconds: Math.round(p.seconds * pace),
            })),
        [exercise, pace]
    );

    const canVibrate =
        typeof navigator !== "undefined" && "vibrate" in navigator;

    useEffect(() => {
        if (!isRunning) return;

        const timer = setTimeout(() => {
            if (secondsLeft > 1) {
                setSecondsLeft(secondsLeft - 1);
                return;
            }

            const nextIndex = (phaseIndex + 1) % phases.length;
            if (nextIndex === 0) setRounds((count) => count + 1);

            setPhaseIndex(nextIndex);
            setSecondsLeft(phases[nextIndex].seconds);

            if (useVibration && canVibrate) navigator.vibrate(30);
        }, 1000);

        return () => clearTimeout(timer);
    }, [isRunning, secondsLeft, phaseIndex, phases, useVibration, canVibrate]);

    const phase = phases[phaseIndex];

    function handleStart() {
        setPhaseIndex(0);
        setSecondsLeft(phases[0].seconds);
        setRounds(0);
        setIsRunning(true);
        if (useVibration && canVibrate) navigator.vibrate(30);
    }

    function handleStop() {
        setIsRunning(false);
        setPhaseIndex(0);
        setSecondsLeft(0);
    }

    const circleScale = isRunning ? phase.scale : 0.6;
    const transitionSeconds = isRunning ? phase.seconds : 0.6;

    return (
        <section className="breathing-page">
            <Link to="/support" className="breathing-back">
                ← Back to Support
            </Link>

            <h1 className="breathing-heading">{exercise.name}</h1>
            <p className="breathing-description">{exercise.description}</p>

            <div className="breathing-stage">
                <div
                    className="breathing-circle"
                    style={{
                        transform: `scale(${circleScale})`,
                        transitionDuration: `${transitionSeconds}s`,
                    }}
                >
                    <span className="breathing-count">
                        {isRunning ? secondsLeft : ""}
                    </span>
                </div>
            </div>

            <p className="breathing-phase" aria-live="polite">
                {isRunning ? phase.label : "Ready when you are"}
            </p>

            {isRunning && rounds > 0 && (
                <p className="breathing-rounds">
                    {rounds} {rounds === 1 ? "round" : "rounds"} completed
                </p>
            )}

            {isRunning ? (
                <button
                    type="button"
                    className="breathing-main-button"
                    onClick={handleStop}
                >
                    Stop
                </button>
            ) : (
                <button
                    type="button"
                    className="breathing-main-button"
                    onClick={handleStart}
                >
                    Start
                </button>
            )}

            {!isRunning && (
                <div className="breathing-pace">
                    <p>Pace</p>
                    {[
                        { value: 1, label: "Standard" },
                        { value: 1.5, label: "Slower" },
                        { value: 2, label: "Slowest" },
                    ].map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            className={`breathing-pace-button ${pace === option.value ? "breathing-pace-button-selected" : ""
                                }`}
                            onClick={() => setPace(option.value)}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            )}

            {canVibrate && (
                <label className="breathing-option">
                    <input
                        type="checkbox"
                        checked={useVibration}
                        onChange={(e) => setUseVibration(e.target.checked)}
                    />
                    Gentle vibration at each change
                </label>
            )}
        </section>
    );
}

export default function BreathingPage() {
    const { exerciseId } = useParams();
    const exercise = EXERCISES[exerciseId];

    if (!exercise) {
        return <Navigate to="/support" replace />;
    }

    return <BreathingSession key={exerciseId} exercise={exercise} />;
}