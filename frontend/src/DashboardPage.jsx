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
                <section
                    className="dashboard-panel dashboard-panel-wide"
                    aria-labelledby="mood-pattern-heading"
                >
                    <h2 id="mood-pattern-heading">Mood over time</h2>
                    <p>
                        This is where we'll connect your mood chart, with a choice
                        of the last 7 or 30 days.
                    </p>
                </section>

                <section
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
                </section>
            </div>
        </section>
    );
}