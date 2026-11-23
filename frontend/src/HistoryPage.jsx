import { useState } from "react";
import { Link } from "react-router";
import MoodChart from "./MoodChart";
import EnergyChart from "./EnergyChart";
import SymptomHeatmap from "./SymptomHeatmap";
import WalkingCalendar from "./WalkingCalendar";
import SleepChart from "./SleepChart";
import SleepEnergyChart from "./SleepEnergyChart";
import WaterShelf from "./WaterShelf";
import "./HistoryPage.css";

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "Europe/Helsinki",
});

const currentMonthFormatter = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "numeric",
    timeZone: "Europe/Helsinki",
});

function getCurrentMonth() {
    const parts = currentMonthFormatter.formatToParts(new Date());
    const year = Number(parts.find((part) => part.type === "year").value);
    const month = Number(parts.find((part) => part.type === "month").value);

    return Date.UTC(year, month - 1, 1);
}

function shiftMonth(monthStart, amount) {
    const date = new Date(monthStart);
    return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + amount, 1);
}

export default function HistoryPage() {
    const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth);
    const monthKey = new Date(selectedMonth).toISOString().slice(0, 7);
    const monthLabel = monthFormatter.format(selectedMonth);
    const isCurrentMonth = selectedMonth >= getCurrentMonth();

    return (
        <main className="history-page">
            <Link className="history-back-link" to="/dashboard">
                ← Back to Dashboard
            </Link>

            <h1 className="history-heading">Your monthly history</h1>

            <div className="history-month-nav" role="group" aria-label="Browse months">
                <button
                    type="button"
                    onClick={() => setSelectedMonth((month) => shiftMonth(month, -1))}
                >
                    Previous month
                </button>

                <p className="history-month-label" aria-live="polite">
                    {monthLabel}
                </p>

                <button
                    type="button"
                    disabled={isCurrentMonth}
                    onClick={() => setSelectedMonth((month) => shiftMonth(month, 1))}
                >
                    Next month
                </button>
            </div>

            <MoodChart month={monthKey} />
            <div className="history-chart-spacer" aria-hidden="true"></div>
            <EnergyChart month={monthKey} />
            <div className="history-chart-spacer" aria-hidden="true"></div>
            <SleepChart month={monthKey} />
            <div className="history-chart-spacer" aria-hidden="true"></div>
            <SleepEnergyChart month={monthKey} />
            <div className="history-chart-spacer" aria-hidden="true"></div>
            <SymptomHeatmap key={monthKey} month={monthKey} />
            <div className="history-chart-spacer" aria-hidden="true"></div>
            <WaterShelf month={monthKey} />
            <div className="history-chart-spacer" aria-hidden="true"></div>
            <WalkingCalendar month={monthKey} />
        </main>
    );
}