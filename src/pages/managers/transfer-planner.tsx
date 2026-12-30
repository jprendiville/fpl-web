import {useState} from "react";
import {useSearchParams} from "react-router-dom";
import {useQuery} from "@tanstack/react-query";
import {isAxiosError} from "axios";
import {api} from "../../lib/api";
import Modal from "../../components/modal";
import PlayerHistoryModal from "../players/player-history";
import {allowed, assign, balance, initial, replace, score, swap} from "./planner";
import type {Draft, Market, Player, Prices, Snapshot} from "./planner";
import {Details, Fixtures, Gain, Headers, Replacements} from "./planner-market";
import {delta, money, pts, useSort} from "./use-planner-sort";
import "../../styles/table.css";
import {useManagerInput} from "./use-manager-input";
import "./transfer-planner.css";

export default function TransferPlanner() {
    const [params, setParams] = useSearchParams();
    const id = params.get("id") || "";
    const {input, setInput} = useManagerInput(id, true);
    const {data, error, isLoading, refetch} = useQuery({
        queryKey: ["transfer-planner", id],
        enabled: /^[1-9]\d{0,9}$/.test(id),
        queryFn: async () => (await api.get<Snapshot>("/transfer-planner/" + id + "/")).data,
        retry: false,
    });
    return <main className="planner">
        <div className="page-toolbar">
            <h1 className="page-title">Transfer Planner{data && " · GW" + data.week}</h1>
            <form className="filters-row" onSubmit={e => {
                e.preventDefault();
                if (id !== input) setParams({id: input});
                else if (error) void refetch();
            }}>
                <label>Manager ID<input type="text" inputMode="numeric" pattern="[1-9][0-9]{0,9}" required
                    value={input} onChange={e => setInput(e.target.value)}/></label>
                <button className="btn" disabled={isLoading || (!!data && id === input)}>Load squad</button>
                <small>Simulation only. Changes stay on this page and are never sent to FPL.</small>
            </form>
        </div>
        {error && <p role="alert">{(isAxiosError(error) && error.response?.data?.detail) || "Couldn’t load the squad."}
            {" "}<button className="btn" onClick={() => refetch()}>Retry</button></p>}
        {data && <Plan key={id + "-" + data.week} data={data}/>}
    </main>;
}

function Plan({data}: {data: Snapshot}) {
    const original = initial(data.picks);
    const [history, setHistory] = useState<Draft[]>([]);
    const plan = history.at(-1) ?? original;
    const [bank, setBank] = useState(String((data.bank ?? 0) / 10));
    const [free, setFree] = useState(data.free_transfers);
    const [sales, setSales] = useState<Prices>({});
    const [pricing, setPricing] = useState(false);
    const [target, setTarget] = useState<number>();
    const [swapping, setSwapping] = useState<number>();
    const [info, setInfo] = useState<Player>();
    const sort = useSort();
    const preview = useQuery({
        queryKey: ["planner-preview", data.week],
        enabled: !data.players.some(p => p.prediction != null && p.prediction !== 0),
        queryFn: async () => (await api.get<{
            week: number; pending?: boolean; points?: Record<number, number>;
        }>("/transfer-planner/preview/")).data,
        refetchInterval: query => query.state.data?.pending ? 2500 : false,
        staleTime: 900000, retry: 1, retryDelay: 5000,
    });
    const forecasts = preview.data?.week === data.week ? preview.data.points : undefined;
    const market: Market = Object.fromEntries(data.players.map(p =>
        [p.id, {...p, prediction: p.prediction ?? forecasts?.[p.id] ?? null}]));
    const player = (i: number) => market[plan.ids[i]];
    const startBank = Math.round(Number(bank) * 10);
    const funds = (draft: Draft) => balance(original, draft, market, startBank, sales);
    const {remaining, transfers} = funds(plan);
    const hit = free == null ? (transfers ? null : 0) : Math.max(0, transfers - free) * 4;
    const value = plan.ids.reduce((sum, id) => sum + market[id].now_cost, 0);
    const moves = original.order.filter(i => original.ids[i] !== plan.ids[i]);
    const previewBank = (i: number) => original.ids.includes(plan.ids[i]) ? sales[plan.ids[i]] ?? player(i).now_cost : player(i).now_cost;
    const invalidBank = !bank || !Number.isFinite(startBank) || Number(bank) < 0 || !Number.isInteger(Number(bank) * 10);
    function apply(next: Draft) {
        setHistory([...history, next]);
        setTarget(undefined);
        setSwapping(undefined);
    }
    function reset() {
        setHistory([]);
        setSwapping(undefined);
        setBank(String((data.bank ?? 0) / 10));
        setSales({});
        setFree(data.free_transfers);
    }
    function metric(field: "prediction" | "ep_next", label: string) {
        const before = score(original, market, field);
        const after = score(plan, market, field);
        const net = hit == null ? null : score(plan, market, field, hit);
        return <tr><th>{label}</th><td>{pts(before)}</td><td>{pts(after)}</td>
            <td><strong>{pts(net)}</strong></td><td><Gain value={delta(net, before)}/></td></tr>;
    }
    function group(title: string, slots: number[]) {
        return <tbody>
            <tr className="tp-group"><td colSpan={12 + data.weeks.length}>{title}</td></tr>
            {slots.sort((a,b) => sort.compare(player(a), player(b))).map(i => {
                const p = player(i);
                const index = plan.order.indexOf(i);
                const starter = index < 11;
                const change = swapping == null || (plan.order.indexOf(swapping) < 11 && starter)
                    ? null : swap(plan, swapping, i, market);
                const incoming = !original.ids.includes(p.id);
                const classes = [!starter && "tp-bench", incoming && "tp-incoming", swapping === i && "tp-selected"];
                return <tr key={i} className={classes.filter(Boolean).join(" ")}>
                    <Details p={p} info={setInfo} incoming={incoming}/>
                    <td>{starter ? <div className="tp-actions">{(["captain","vice"] as const).map(role =>
                        <button key={role} className="btn" aria-label={role + " " + p.name} aria-pressed={plan[role] === i}
                            onClick={() => apply(assign(plan, role, i))}>{role === "captain" ? "C" : "V"}</button>)}</div>
                        : index === 11 ? "GK" : "Bench " + (index - 11)}</td>
                    <td><button className="btn" disabled={swapping != null && swapping !== i && !change}
                        aria-label={"Swap " + p.name} onClick={() => change ? apply(change) : setSwapping(swapping === i ? undefined : i)}>
                        {swapping === i ? "Cancel" : swapping == null ? "Swap" : "Choose"}</button></td>
                    <td><button className="btn" disabled={invalidBank || swapping != null} aria-label={"Replace " + p.name}
                        onClick={() => setTarget(i)}>Transfer</button></td>
                    <Fixtures data={data} team={p.team}/>
                </tr>;
            })}
        </tbody>;
    }

    return <>
        <p>Published GW{data.source_week} squad{data.chip === "cached" ? " (cached)" : data.chip ? " · Chip " + data.chip : ""}.
            {" "}{data.free_transfers == null
                ? "Transfer history unavailable. Set free transfers to calculate hits."
                : "Free transfers estimated from published history. Adjust for any moves since the deadline."}
            {" "}Selling prices default to current prices.</p>
        <div className="tp-overview">
            <div className="tp-controls">
                <label>Starting bank (£m)<input type="number" min="0" step=".1" value={bank} onChange={e => setBank(e.target.value)}/></label>
                <label>Free transfers<select value={free ?? ""} onChange={e => setFree(Number(e.target.value))}>
                    {free == null && <option value="" disabled>Set manually</option>}
                    {[0,1,2,3,4,5].map(n => <option key={n}>{n}</option>)}</select></label>
                <button className="btn" onClick={() => setPricing(true)}>Selling prices</button>
                <div className="tp-stats">
                    <span>Squad value <b>{money(value)}</b></span>
                    <span>Remaining <b className={remaining < 0 ? "tp-down" : ""}>{invalidBank ? "—" : money(remaining)}</b></span>
                    <span>Transfers <b>{transfers}</b></span><span>Cost <b>{hit == null ? "—" : hit + " pts"}</b></span>
                </div>
                <button className="btn" disabled={!history.length} onClick={() => {setHistory(history.slice(0,-1)); setSwapping(undefined);}}>Undo last change</button>
                <button className="btn" onClick={reset}>Reset squad</button>
            </div>
            <div className="tp-summary" aria-live="polite">
                <table><caption>GW{data.week} · Starting XI including captain</caption>
                    <thead><tr><th>Points</th><th>Original</th><th>Proposed</th><th>After hits</th><th>Gain</th></tr></thead>
                    <tbody>{metric("prediction", "Model")}{metric("ep_next", "FPL xP")}</tbody>
                </table>
                <small>{preview.isFetching || preview.data?.pending ? "Calculating provisional predictions…" : forecasts ? "Provisional model using completed gameweeks. " : ""}
                    {preview.isError && <button className="btn" onClick={() => preview.refetch()}>Retry forecast</button>}
                    {" "}— indicates missing data.</small>
            </div>
        </div>
        {(invalidBank || remaining < 0) && <p role="alert" className="tp-down">{invalidBank ? "Enter a non-negative bank in £0.1m increments." : "Over budget by " + money(-remaining) + ". You can keep making transfers."}</p>}
        {moves.length > 0 && <div className="tp-moves">{moves.map(i => {
            const out = market[original.ids[i]];
            const reverted = replace(plan, i, out.id);
            return <span key={i}>{out.name} → {player(i).name} {" "}
                <button className="btn" disabled={!allowed(plan,i,out,market)}
                    onClick={() => apply(reverted)}>Undo transfer</button></span>;
        })}</div>}
        {swapping != null && <p role="status">Swapping {player(swapping).name}. Choose an eligible player below. A replacement inherits the captain or vice-captain role.</p>}
        <div className="table-wrap"><div className="table-scroll"><table className="data">
            <thead><tr className="fake-header"><Headers sort={sort}/><th>Role</th><th>Lineup</th><th>Market</th>
                {data.weeks.map(w => <th key={w}>GW{w}</th>)}</tr></thead>
            {group("Starting XI", plan.order.slice(0,11))}
            {group("Bench", plan.order.slice(11))}
        </table></div></div>
        {target != null && <Replacements data={data} outgoing={player(target)}
            candidates={Object.values(market).filter(p => allowed(plan,target,p,market))}
            budget={remaining + previewBank(target)} select={p => apply(replace(plan,target,p.id))}
            close={() => setTarget(undefined)} hidden={!!info} info={setInfo}/>}
        {info && <PlayerHistoryModal open playerId={info.id} summary={info} onClose={() => setInfo(undefined)}/>}
        {pricing && <SellingPrices players={original.ids.map(id => market[id])} sales={sales}
            close={() => setPricing(false)} save={prices => {setSales(prices); setPricing(false);}}/>}
    </>;
}

function SellingPrices({players, sales, save, close}: {
    players: Player[]; sales: Prices; save: (prices: Prices) => void; close: () => void;
}) {
    return <Modal open onClose={close} title="Selling prices (£m)" width={600}>
        <form className="tp-controls" onSubmit={e => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget);
            save(Object.fromEntries(players.map(p => [p.id, Math.round(Number(fields.get(String(p.id))) * 10)])));
        }}>
            {players.map(p => <label key={p.id}>{p.name}
                <input required name={String(p.id)} type="number" min=".1" max={p.now_cost / 10} step=".1"
                    defaultValue={(sales[p.id] ?? p.now_cost) / 10}/></label>)}
            <button type="submit" className="btn">Apply prices</button>
        </form>
    </Modal>;
}
