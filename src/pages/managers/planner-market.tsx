import {useState} from "react";
import {RiInformation2Line} from "react-icons/ri";
import Modal from "../../components/modal";
import PaginationBar from "../../components/paginationbar";
import {getFdrColors} from "../../features/teams/team-utils";
import type {Player, Snapshot} from "./planner";

import {money, pts, delta, useSort} from "./use-planner-sort";
export function Gain({value}: {value: number | null}) {
    return <span className={value && value > 0 ? "tp-up" : value && value < 0 ? "tp-down" : ""}>
        {value != null && value > 0 && "+"}{pts(value)}
    </span>;
}


export function Headers({sort}: {sort: ReturnType<typeof useSort>}) {
    return <>{sort.header("name")}<th>Info</th><th>Status</th>{sort.header("team")}{sort.header("type")}
        {sort.header("now_cost")}{sort.header("form")}{sort.header("prediction")}{sort.header("ep_next")}</>;
}

export function Details({p, info, incoming = false}: {p: Player; info: (p: Player) => void; incoming?: boolean}) {
    const status = [p.description || p.status, p.news].filter(Boolean).join(" · ");
    return <>
        <td className="freeze-0 col-player">
            {incoming && <span className="tp-in-label" title="Transferred in" aria-label="Transferred in">IN</span>}
            {p.name}
        </td>
        <td className="center"><button className="btn-history" title="View history"
            aria-label={"View history for " + p.name} onClick={() => info(p)}><RiInformation2Line size={18}/></button></td>
        <td className="center"><span className="tp-status" role="img" aria-label={status}
            title={status} style={{background: p.colour || "#999"}}/></td>
        <td>{p.team}</td><td>{p.type}</td><td className="num">{money(p.now_cost)}</td>
        <td className="num">{p.form ?? "—"}</td><td className="num">{pts(p.prediction)}</td>
        <td className="num">{pts(p.ep_next)}</td>
    </>;
}

const colors = getFdrColors();
export function Fixtures({data, team}: {data: Snapshot; team: string}) {
    return <>{data.weeks.map(week => {
        const games = data.fixtures[team]?.[week];
        return <td className="center" key={week} style={{background: games?.length === 1 ? colors[games[0].difficulty] : undefined}}>
            {games?.length ? games.map(g => <div key={g.text} style={{background: colors[g.difficulty]}}>{g.text}</div>) : "—"}
        </td>;
    })}</>;
}

type Props = {
    data: Snapshot; outgoing: Player; candidates: Player[]; budget: number;
    select: (p: Player) => void; close: () => void; info: (p: Player) => void; hidden: boolean;
};

export function Replacements({data, outgoing, candidates, budget, select, close, info, hidden}: Props) {
    const [name, setName] = useState("");
    const [team, setTeam] = useState("");
    const [status, setStatus] = useState("");
    const [price, setPrice] = useState("");
    const [page, go] = useState(1);
    const sort = useSort(candidates.some(p => p.prediction != null) ? "prediction" : "ep_next");
    const rows = candidates.filter(p => p.name.toLowerCase().includes(name.trim().toLowerCase())
        && (!team || p.club === team) && (!status || p.status === status)
        && (!price || p.now_cost <= Math.round(Number(price) * 10))).sort(sort.compare);
    const size = data.page_size;
    const pages = Math.max(1, Math.ceil(rows.length / size));
    const statuses = new Map(candidates.map(p => [p.status, p.description || p.status]));
    const available = budget < 0 ? money(-budget) + " short after sale" : money(budget) + " available";
    return <Modal open={!hidden} onClose={close} title={"Replace " + outgoing.name + " · " + available} width={1240}>
        <div className="tp-market">
            <div className="filters-row" onChange={() => go(1)}>
                <label>Player<input type="text" value={name} onChange={e => setName(e.target.value)}/></label>
                <label>Team<select value={team} onChange={e => setTeam(e.target.value)}>
                    <option value="">All</option>{[...new Set(candidates.map(p => p.club))].sort().map(t => <option key={t}>{t}</option>)}
                </select></label>
                <label>Status<select value={status} onChange={e => setStatus(e.target.value)}>
                    <option value="">All</option>{[...statuses].map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select></label>
                <label>Max price (£m)<input type="number" step=".1" min="0" placeholder="Any price"
                    value={price} onChange={e => setPrice(e.target.value)}/></label>
            </div>
            <p>{rows.length} eligible {outgoing.type} players · Gains compare individual GW{data.week} points before captaincy or hits.</p>
            <div className="table-wrap"><div className="table-scroll"><table className="data">
                <thead onClick={() => go(1)}><tr className="fake-header"><Headers sort={sort}/>
                    <th>Pred gain</th><th>xP gain</th><th>Transfer</th>
                    {data.weeks.map(w => <th key={w}>GW{w}</th>)}</tr></thead>
                <tbody>{rows.slice((page - 1) * size, page * size).map(p => <tr key={p.id}>
                    <Details p={p} info={info}/>
                    <td><Gain value={delta(p.prediction, outgoing.prediction)}/></td>
                    <td><Gain value={delta(p.ep_next, outgoing.ep_next)}/></td>
                    <td><button className="btn" aria-label={"Select " + p.name} onClick={() => select(p)}>Select</button></td>
                    <Fixtures data={data} team={p.team}/>
                </tr>)}</tbody>
            </table></div></div>
            <PaginationBar page={page} totalPages={pages} canGoFirst={page > 1} canGoPrev={page > 1}
                canGoNext={page < pages} canGoLast={page < pages} onFirst={() => go(1)} onPrev={() => go(page - 1)}
                onNext={() => go(page + 1)} onLast={() => go(pages)}/>
        </div>
    </Modal>;
}
