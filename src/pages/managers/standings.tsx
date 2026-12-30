import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../../lib/api";
import "../../styles/table.css";

type Pick = { name: string; points: number | null; multiplier: number; captain: boolean };
type Row = {
    entry: number; player_name: string; entry_name: string;
    rank: number; previous_rank: number | null; total: number;
    event_total: number; cost: number | null; expected: number | null; squad: Pick[];
};
type Table = { name: string | null; gameweek: number | null; weeks: number[]; results: Row[] };

function Squad({ picks }: { picks: Pick[] }) {
    if (!picks.length) return <>Unavailable</>;
    return <details>
        <summary style={{ cursor: "pointer" }}>View squad</summary>
        {picks.map((p, index) => (
            <div key={index} style={{ opacity: p.multiplier ? 1 : 0.65 }}>
                {p.name}{p.captain && " (C)"} · {p.points ?? "–"}
                {p.multiplier > 1 ? " × " + p.multiplier : !p.multiplier && " (bench)"}
            </div>
        ))}
    </details>;
}

export default function LeagueStandingsPage({ live = false }: { live?: boolean }) {
    const { league_id } = useParams();
    const [params, setParams] = useSearchParams();
    const week = live ? null : params.get("gameweek");
    const ids = params.get("ids") ?? "";
    const back = "?ids=" + encodeURIComponent(ids);
    const mode = live ? "live" : "standings";
    const { data, isError, isFetching, refetch } = useQuery({
        queryKey: [mode, league_id, week],
        queryFn: async () => (await api.get<Table>(`/${mode}/${league_id}/`, {
            params: { gameweek: week },
        })).data,
        refetchInterval: live ? 60000 : false,
    });
    return <main className="mx-auto max-w-6xl px-4 page--compact">
        <Link to={"/manager-leagues" + back}>← Manager leagues</Link>
        <h2>{data?.name || "League " + league_id} · {live ? "Live standings" : "Classic standings"}</h2>
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
            {data?.gameweek && (live ? <strong>GW{data.gameweek}</strong> :
                <label>Gameweek <select value={data.gameweek} onChange={e => {
                    const next = new URLSearchParams(params);
                    next.set("gameweek", e.target.value);
                    setParams(next);
                }}>
                    {data.weeks.map(w => <option key={w} value={w}>{w}</option>)}
                </select></label>)}
            <Link to={`/${live ? "standings" : "live"}/${league_id}${back}`}>
                {live ? "Classic standings" : "Live standings"}
            </Link>
            <button className="btn" disabled={isFetching} onClick={() => refetch()}>Refresh</button>
        </div>
        {isError && <p role="alert">Couldn’t update standings. Please retry.</p>}
        {data && !data.gameweek && <p>{live ? "No gameweek is live right now." : "No gameweeks have finished yet."}</p>}
        {data?.gameweek && !data.results.length && <p>No standings available. Reload the league from Manager leagues.</p>}
        {!!data?.results.length && <>
            <p>{live ? "Provisional points include transfer costs and refresh every minute." :
                "GW points are before transfer costs. Season totals include deductions."}</p>
            <div className="table-wrap"><div className="table-scroll">
                <table className="data" style={{ minWidth: 760 }}>
                    <thead><tr>{["Rank", "Move", "Manager", "Team", live ? "Live" : "GW", "Cost", "Expected", "Total", "Squad"].map(h =>
                        <th key={h}>{h}</th>)}</tr></thead>
                    <tbody>{data.results.map(r => {
                        const move = r.previous_rank === null ? 0 : r.previous_rank - r.rank;
                        return <tr key={r.entry} style={ids.split(",").includes(String(r.entry)) ? { fontWeight: 700 } : undefined}>
                            <td>{r.rank}</td>
                            <td>{move ? (move > 0 ? "▲ " : "▼ ") + Math.abs(move) : "–"}</td>
                            <td><Link to={"/managers?ids=" + r.entry}>{r.player_name}</Link></td>
                            <td>{r.entry_name}</td><td>{r.event_total}</td><td>{r.cost ?? "–"}</td>
                            <td>{r.expected?.toFixed(2) ?? "–"}</td><td><strong>{r.total}</strong></td>
                            <td><Squad picks={r.squad} /></td>
                        </tr>;
                    })}</tbody>
                </table>
            </div></div>
        </>}
    </main>;
}
