import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { FaLinkedin, FaGithub } from "react-icons/fa";
import "./AboutPage.css";

export default function AboutPage() {
    return (
        <section className="about-page">
            <Link to="/" className="about-back">
                <ArrowLeft size={18} aria-hidden="true" />
                <span>Back</span>
            </Link>

            <h1>About SabaiMai</h1>
            <p className="about-tagline">
                A gentle space to pause, reflect, and care for yourself.
            </p>

            <section>
                <h2>Why SabaiMai exists</h2>
                <p>
                    SabaiMai supports your mental well-being through perimenopause.
                    You can notice how you feel, see patterns over time, and find
                    small moments of calm, without pressure to track everything
                    perfectly.
                </p>
            </section>

            <section>
                <h2>How to use SabaiMai</h2>
                <ul>
                    <li><strong>Check in:</strong> note your mood, symptoms, and your cycle. Every detail is optional.</li>
                    <li><strong>Explore your patterns:</strong> look back on your dashboard to see trends and insights.</li>
                    <li>
                        <strong>Visit Support:</strong> read today's quote and try a
                        guided breathing exercise whenever you would like a quiet moment.
                    </li>
                </ul>
                <p>There is no perfect routine. Use what feels helpful.</p>
            </section>

            <section>
                <h2>A little reminder</h2>
                <p>
                    SabaiMai is a wellness tool, not a medical service. It does not
                    diagnose or replace advice from a healthcare professional.
                </p>
            </section>

            <section>
                <h2>Meet the developer</h2>
                <p>
                    Hi, I'm <strong>Mayuree Reunsati</strong>, the developer behind
                    SabaiMai. I wanted to build a space that feels supportive, not
                    another task on your list.
                </p>
                <div className="about-links">
                    <a
                        href="https://www.linkedin.com/in/mayuree-reunsati/"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <FaLinkedin size={20} aria-hidden="true" />
                        <span>LinkedIn</span>
                    </a>

                    <a
                        href="https://github.com/mareerray"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <FaGithub size={20} aria-hidden="true" />
                        <span>GitHub</span>
                    </a>
                </div>            </section>
        </section>
    );
}