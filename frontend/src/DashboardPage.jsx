import MoodChart from "./MoodChart";
import EnergyChart from "./EnergyChart";
import WaterIntake from "./WaterIntake";
import "./Dashboard.css";

export default function DashboardPage() {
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
                <MoodChart />
                <EnergyChart />
                <WaterIntake />
                {/* <section
                    className="dashboard-panel"
                    aria-labelledby="recent-checkins-heading"
                >
                    <h2 id="recent-checkins-heading">Recent check-ins</h2>
                    <p>
                        Your saved moods and notes will be connected here next.
                    </p>
                </section>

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