import { useState } from "react";
import MoodChart from "./MoodChart";
import EnergyChart from "./EnergyChart";
import WaterIntake from "./WaterIntake";
import RecentCheckins from "./RecentCheckins";
import "./Dashboard.css";

export default function DashboardPage() {
    const [totalGlasses, setTotalGlasses] = useState(0);

    return (
        <section aria-labelledby="dashboard-heading">
            <div className="dashboard-heading">
                <p className="dashboard-eyebrow">Your dashboard</p>

                <h1 id="dashboard-heading">
                    Your wellbeing, gently understood.
                </h1>

                <p>A little perspective on how you've been feeling.</p>
            </div>

            <div className="dashboard-grid">
  
                <RecentCheckins totalGlasses={totalGlasses} />

                <WaterIntake 
                    totalGlasses={totalGlasses}
                    setTotalGlasses={setTotalGlasses}
                />

                <MoodChart />
                <EnergyChart />

                {/*

                <section
                    className="dashboard-panel"
                    aria-labelledby="symptoms-heading"
                >
                    <h2 id="symptoms-heading">Symptoms and cycle</h2>
                    <p>
                        We'll add this view after symptom and cycle logging
                        are available.
                    </p>
                </section> */}
            </div>
        </section>
    );
}