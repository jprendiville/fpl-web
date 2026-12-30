import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import "./live-fixtures.css";

type PlayerStat = { name: string; value: number };
type Stat = { identifier: string; home: PlayerStat[]; away: PlayerStat[] };
type Match = {
    id: number; kickoff_time: string | null; home: string; away: string;
    team_h_score: number | null; team_a_score: number | null;
    started: boolean; finished: boolean; finished_provisional: boolean;
    minutes: number | null; stats: Stat[];
};
type Fixtures = {
    weeks: number[]; gameweek: number | null; active: boolean;
    updated: string | null; stale: boolean; results: Match[];
};

const date = new Intl.DateTimeFormat("en-IE", { dateStyle: "full" });
const time = new Intl.DateTimeFormat("en-IE", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const day = (match: Match) => match.kickoff_time ? date.format(new Date(match.kickoff_time)) : "Date to be confirmed";

function Stats({ players }: { players: PlayerStat[] }) {
    return <div>{players.map((p, i) => <div key={i}>{p.name} <strong>{p.value}</strong></div>)}</div>;
}

function Fixture({ match: m }: { match: Match }) {
    const ended = m.finished || m.finished_provisional;
    const live = m.started && !ended;
    const score = m.started || ended
        ? `${m.team_h_score ?? "–"} – ${m.team_a_score ?? "–"}`
        : m.kickoff_time ? time.format(new Date(m.kickoff_time)) : "TBC";
    return <details>
        <summary className="fixture-grid">
            <strong>{m.home}</strong>
            <span className={live ? "score playing" : "score"}>
                {score}
                <small>{ended ? "FT" : live ? (m.minutes == null ? "Live" : `Live · ${m.minutes}′`) : "Kickoff"}</small>
            </span>
            <strong>{m.away}</strong>
        </summary>
        <div className="fixture-stats">
            {!m.stats.length && <p>{m.started ? "No statistics available yet." : "Statistics appear after kickoff."}</p>}
            {m.stats.map(s => <div className="fixture-grid" key={s.identifier}>
                <Stats players={s.home} />
                <span>{s.identifier === "bps" ? "BPS" : s.identifier.replaceAll("_", " ")}</span>
                <Stats players={s.away} />
            </div>)}
        </div>
    </details>;
}

export default function LiveFixturesPage() {
    const [params, setParams] = useSearchParams();
    const week = params.get("gameweek");
    const { data, isFetching, isError, refetch } = useQuery({
        queryKey: ["live-fixtures", week],
        queryFn: async () => (await api.get<Fixtures>("/live-fixtures/", {
            params: week ? { gameweek: week } : {},
        })).data,
        refetchInterval: query => query.state.data?.active || query.state.status === "error" ? 60000 : false,
        refetchOnWindowFocus: true,
    });

    return <main className="live-fixtures">
        <header>
            <h1>Live Fixtures</h1>
            {data?.gameweek && <label>Gameweek <select value={data.gameweek}
                onChange={e => setParams({ gameweek: e.target.value })}>
                {data.weeks.map(w => <option key={w} value={w}>{w}</option>)}
            </select></label>}
            <button type="button" className="btn" disabled={isFetching} onClick={() => refetch()}>
                {isFetching ? "Updating…" : "Refresh"}
            </button>
        </header>
        {isError && <p role="alert">Couldn’t load fixtures. <button onClick={() => setParams({})}>Current week</button></p>}
        {data?.stale && <p role="alert">Live feed unavailable. Showing saved fixtures. Scores may be out of date.</p>}
        {data && <>
            <p className="fixture-info">Local times · Select a match for player stats
                {data.active && " · Refreshes every minute"}
                {data.updated && ` · Updated ${time.format(new Date(data.updated))}`}
            </p>
            {!data.results.length && <p>No fixtures scheduled.</p>}
            {data.results.map((match, index, list) => <div key={match.id}>
                {(!index || day(list[index - 1]) !== day(match)) && <h2>{day(match)}</h2>}
                <Fixture match={match} />
            </div>)}
        </>}
    </main>;
}
