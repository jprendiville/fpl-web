import { Link } from "react-router-dom";

export default function HomePage() {
    return (
        <main className="mx-auto max-w-6xl px-4 py-10">
            <div className="page-toolbar">
                <h1 className="page-title">Fantasy Premier League</h1>
                <div className="filters-row">
                    <Link className="btn" to="/managers">Managers</Link>
                    <Link className="btn" to="/manager-leagues">Manager Leagues</Link>
                    <Link className="btn" to="/live-fixtures">Live Fixtures</Link>
                    <Link className="btn" to="/players">Players</Link>
                    <Link className="btn" to="/predictions">Predictions</Link>
                    <Link className="btn" to="/prediction-evaluator">Prediction Evaluator</Link>
                </div>
            </div>
        </main>
    );
}
