import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {api} from "../../lib/api";
import {usePlayerOptions} from "../../features/players/use-player-options";
import PlayerHistoryModal, {type PlayerSummary} from "./player-history";
import PaginationBar from "../../components/paginationbar";
import {RiInformation2Line} from "react-icons/ri";
import "../../styles/table.css";
import "./prediction-evaluator.css";

type Fixture = { opponent: string | null; home: boolean; home_score: number | null; away_score: number | null };
type Player = Required<PlayerSummary> & {
    id: number; name: string; team: string; team_id: number; type: string; type_id: number;
    predicted: number; actual: number; difference: number; minutes: number | null; fixtures: Fixture[];
};
type Results = {
    weeks: number[]; gameweek: number | null; players: Player[];
    default_minutes: number; default_actual: number; page_size: number;
};
const columns = {
    name: "Player", type: "Pos", team: "Team", fixtures: "Opponent", minutes: "Minutes",
    predicted: "Predicted", actual: "Actual", difference: "Difference"
};
type Column = keyof typeof columns;
const keys = Object.keys(columns) as Column[];
const defaults = {name: "", team: "", position: "", predicted: "", actual: "", minutes: "", outcome: ""};

function opponents(p: Player) {
    return p.fixtures.map(f => !f.opponent ? "—" : f.opponent + (f.home ? " (H)" : " (A)") +
        (f.home_score == null || f.away_score == null ? "" : " " + f.home_score + "–" + f.away_score)).join(", ");
}

function sorted(players: Player[], key: Column, descending = true) {
    const value = (p: Player) => key === "fixtures" ? opponents(p) : p[key];
    return [...players].sort((a, b) => {
        const x = value(a), y = value(b);
        if (x == null || y == null) return Number(x == null) - Number(y == null);
        const order = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
        return (descending ? -order : order) || a.name.localeCompare(b.name) || a.id - b.id;
    });
}

function Summary({players}: {players: Player[]}) {
    function mean(fn: (p: Player) => number, suffix = "") {
        return players.length ? (players.reduce((sum, p) => sum + fn(p), 0) / players.length).toFixed(2) + suffix : "—";
    }
    const stats = {
        "Players evaluated": players.length,
        "Average predicted": mean(p => p.predicted),
        "Average actual": mean(p => p.actual),
        "Mean absolute error": mean(p => Math.abs(p.difference)),
        "Within ±2 points": mean(p => Math.abs(p.difference) <= 2 ? 100 : 0, "%")
    };
    return <dl>{Object.entries(stats).map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

type TableProps = {players: Player[]; open: (p: Player) => void};

function HistoryCell({player, open}: {player: Player; open: TableProps["open"]}) {
    return <td className="col-history center">
        <button className="btn-history" title="View history" aria-label={"View history for " + player.name}
                onClick={() => open(player)}><RiInformation2Line size={18}/></button>
    </td>;
}

function Rankings({players, open}: TableProps) {
    const [limit, setLimit] = useState(10);
    const predicted = sorted(players, "predicted").slice(0, limit);
    const actual = sorted(players, "actual").slice(0, limit);
    const both = new Set(predicted.filter(p => actual.includes(p)).map(p => p.id));
    function list(title: string, rows: Player[]) {
        return <div className="transfers-column">
            <div className="table-wrap"><div className="table-scroll"><table className="data">
            <caption>{title}</caption>
            <thead><tr className="fake-header"><th>#</th><th>Player</th><th className="col-history center">History</th><th>Team</th><th className="num">Predicted</th><th className="num">Actual</th></tr></thead>
            <tbody>{rows.map((p, i) => <tr key={p.id} className={both.has(p.id) ? "shared" : ""}>
                <td>{i + 1}</td><td>{p.name}</td>
                <HistoryCell player={p} open={open}/>
                <td>{p.team}</td><td className="num">{p.predicted.toFixed(2)}</td><td className="num">{p.actual}</td>
            </tr>)}</tbody>
        </table></div></div></div>;
    }
    return <>
        <div className="filters-row ev-limit"><label>Show <select value={limit} onChange={e => setLimit(Number(e.target.value))}>
            {[5, 10, 20, 50].map(n => <option key={n} value={n}>Top {n}</option>)}
        </select></label> {both.size} of {actual.length} appear in both lists (highlighted). Ties sorted by name.</div>
        <div className="transfers-grid">{list("Top predicted", predicted)}{list("Top actual", actual)}</div>
    </>;
}

function Comparison({players, open, page, goPage, pageSize}: TableProps & {
    page: number; goPage: (page: number) => void; pageSize: number;
}) {
    const totalPages = Math.ceil(players.length / pageSize);
    page = Math.min(page, totalPages);
    const [key, setKey] = useState<Column>("predicted");
    const [desc, setDesc] = useState(true);
    function sort(column: Column) {
        goPage(1);
        setDesc(column === key ? !desc : !["name", "team", "type", "fixtures"].includes(column));
        setKey(column);
    }
    const rows = sorted(players, key, desc).slice((page - 1) * pageSize, page * pageSize);
    return <>
        <div className="table-wrap"><div className="table-scroll" key={page}><table className="data">
        <thead><tr className="fake-header">
            <th className="col-player freeze-0" aria-sort={key !== "name" ? "none" : desc ? "descending" : "ascending"}>
                <button onClick={() => sort("name")}>Player{key === "name" && (desc ? " ↓" : " ↑")}</button>
            </th>
            <th className="col-history center">History</th>
            {keys.slice(1).map(k => <th key={k} className={["minutes", "predicted", "actual", "difference"].includes(k) ? "num" : "center"} aria-sort={key !== k ? "none" : desc ? "descending" : "ascending"}>
            <button onClick={() => sort(k)}>{columns[k]}{key === k && (desc ? " ↓" : " ↑")}</button>
        </th>)}</tr></thead>
        <tbody>{rows.map(p => <tr key={p.id}>
            <td className="col-player freeze-0">{p.name}</td>
            <HistoryCell player={p} open={open}/>
            <td className="center">{p.type}</td><td className="center">{p.team}</td>
            <td className="center">{opponents(p)}</td><td className="num">{p.minutes ?? "—"}</td>
            <td className="num">{p.predicted.toFixed(2)}</td><td className="num">{p.actual}</td>
            <td className={p.difference > 1 ? "num above" : p.difference < -1 ? "num below" : "num"}>
                {p.difference > 0 && "+"}{p.difference.toFixed(2)}
            </td>
        </tr>)}</tbody>
        </table></div></div>
        <PaginationBar page={page} totalPages={totalPages}
            canGoFirst={page > 1} canGoPrev={page > 1}
            canGoNext={page < totalPages} canGoLast={page < totalPages}
            onFirst={() => goPage(1)} onPrev={() => goPage(page - 1)}
            onNext={() => goPage(page + 1)} onLast={() => goPage(totalPages)}
        />
    </>;
}

export default function PredictionEvaluator() {
    const [week, setWeek] = useState<number>();
    const [page, goPage] = useState(1);
    const [rankings, setRankings] = useState(false);
    const [selected, open] = useState<Player>();
    const [overrides, setFilters] = useState<Partial<typeof defaults>>({});
    const {teamOptions, typeOptions} = usePlayerOptions();
    const {data, isError, refetch} = useQuery({
        queryKey: ["prediction-evaluator", week],
        queryFn: async () => (await api.get<Results>("/prediction-evaluator/", {params: {gameweek: week}})).data
    });
    const filters = {
        ...defaults,
        minutes: String(data?.default_minutes ?? ""),
        actual: String(data?.default_actual ?? ""),
        ...overrides
    };
    function bind(key: keyof typeof defaults) {
        return {value: filters[key], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
            setFilters({...overrides, [key]: e.target.value})};
    }
    if (isError || !data?.gameweek) return <main className="evaluator">
        {isError ? <p>Couldn’t load predictions. <button className="btn" onClick={() => refetch()}>Retry</button></p>
            : <p>{data ? "No completed gameweeks with predictions yet." : "Loading predictions…"}</p>}
    </main>;
    const players = data.players.filter(p =>
        p.name.toLowerCase().includes(filters.name.trim().toLowerCase()) &&
        (!filters.team || p.team_id === Number(filters.team)) &&
        (!filters.position || p.type_id === Number(filters.position)) &&
        (!filters.predicted || p.predicted >= Number(filters.predicted)) &&
        (!filters.actual || p.actual >= Number(filters.actual)) &&
        (!filters.minutes || (p.minutes != null && p.minutes >= Number(filters.minutes))) &&
        (!filters.outcome || filters.outcome === (p.difference > 1 ? "over" : p.difference < -1 ? "under" : "accurate"))
    );
    const Table = rankings ? Rankings : Comparison;
    return <main className="mx-auto max-w-6xl px-4 evaluator">
        <div className="page-toolbar">
        <header><h1 className="page-title">Prediction Evaluator</h1>
            <button className="btn" aria-pressed={!rankings} onClick={() => setRankings(false)}>Comparison</button>
            <button className="btn" aria-pressed={rankings} onClick={() => setRankings(true)}>Rankings</button>
        </header>
        <div className="filters-row" onChange={() => goPage(1)}>
            <label>Gameweek<select value={data.gameweek} onChange={e => setWeek(Number(e.target.value))}>
                {data.weeks.map(w => <option key={w} value={w}>GW{w}</option>)}
            </select></label>
            <label>Player<input type="text" placeholder="Search" {...bind("name")}/></label>
            <label>Position<select {...bind("position")}><option value="">All</option>
                {typeOptions.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
            <label>Team<select {...bind("team")}><option value="">All</option>
                {teamOptions.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
            <label>Min predicted<input type="number" step="0.01" {...bind("predicted")}/></label>
            <label>Min actual<input type="number" {...bind("actual")}/></label>
            <label>Min minutes<input type="number" min="0" {...bind("minutes")}/></label>
            <label>Outcome<select {...bind("outcome")}><option value="">All</option>
                <option value="over">Overperformed (&gt; +1)</option>
                <option value="accurate">Accurate (±1)</option>
                <option value="under">Underperformed (&lt; −1)</option>
            </select></label>
            <button className="btn" onClick={() => {setFilters({}); goPage(1);}}>Reset filters</button>
        </div>
        </div>
        <Summary players={players}/>
        <p>Difference = actual − predicted. Scores show home team first. Stored predictions may have been recalculated.
            {data.gameweek === 1 && " GW1 uses a two-point baseline."}</p>
        {players.length ? <Table players={players} open={open} page={page} goPage={goPage} pageSize={data.page_size}/> : <p>No players match these filters.</p>}
        {selected && <PlayerHistoryModal open playerId={selected.id} summary={selected} onClose={() => open(undefined)}/>}
    </main>;
}
