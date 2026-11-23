import { useState } from "react";
import { Link } from "react-router";
import MoodChart from "./MoodChart";
import EnergyChart from "./EnergyChart";
import WaterIntake from "./WaterIntake";
import RecentCheckins from "./RecentCheckins";
import SymptomHeatmap from "./SymptomHeatmap";
import WalkingCalendar from "./WalkingCalendar";
import SleepChart from "./SleepChart";
import SleepEnergyChart from "./SleepEnergyChart";
import "./Dashboard.css";

export default function DashboardPage() {
    const [totalGlasses, setTotalGlasses] = useState(0);

    return (
        <section aria-labelledby="dashboard-heading" className="dashboard-page">
            <div className="dashboard-heading">
                {/* <p className="dashboard-eyebrow">Dashboard</p> */}

                <h1 id="dashboard-heading">
                    Your wellbeing at a glance
                </h1>

                <p>A little perspective on how you've been feeling.</p>
            </div>

            <div className="dashboard-history-row">
                <Link to="/history" className="dashboard-history-link">
                    Browse by month
                </Link>
            </div>

            <div className="dashboard-grid">

                <RecentCheckins totalGlasses={totalGlasses} />

                <WaterIntake
                    totalGlasses={totalGlasses}
                    setTotalGlasses={setTotalGlasses}
                />

                <MoodChart />
                <EnergyChart />
                <SleepChart />
                <SleepEnergyChart />
                <SymptomHeatmap />
                <WalkingCalendar />

            </div>
        </section>
    );
}