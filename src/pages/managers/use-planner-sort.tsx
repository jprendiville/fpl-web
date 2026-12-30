import {useState} from "react";
import type {Player} from "./planner";

export const money = (tenths: number) => "£" + (tenths / 10).toFixed(1) + "m";
export const pts = (n: number | null) => n == null ? "—" : n.toFixed(2);
export const delta = (a: number | null, b: number | null) => a == null || b == null ? null : a - b;

export type SortKey = "name" | "team" | "type" | "form" | "now_cost" | "prediction" | "ep_next";
const labels = {name: "Player", team: "Team", type: "Pos", form: "Form", now_cost: "Price", prediction: "Pred", ep_next: "FPL xP"};
export function useSort(start?: SortKey) {
    const [key, setKey] = useState(start);
    const [desc, setDesc] = useState(true);
    function header(field: SortKey) {
        return <th className={field === "name" ? "freeze-0 col-player" : "center"}>
            <button type="button" onClick={() => {
                setDesc(key === field ? !desc : !["name", "team", "type"].includes(field));
                setKey(field);
            }}>{labels[field]}{field === key ? desc ? " ↓" : " ↑" : ""}</button>
        </th>;
    }
    function compare(a: Player, b: Player) {
        if (!key) return 0;
        const x = a[key], y = b[key];
        if (x == null || y == null) return Number(x == null) - Number(y == null);
        const order = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
        return (desc ? -order : order) || a.name.localeCompare(b.name);
    }
    return {header, compare};
}
