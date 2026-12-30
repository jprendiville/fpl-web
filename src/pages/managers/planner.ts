export type Player = {
    id: number; name: string; team: string; club: string; position: number; type: string;
    status: string; colour: string | null; description: string | null; news: string;
    now_cost: number; form: number | null; total_points: number | null; vapm: number | null;
    prediction: number | null; ep_next: number | null;
};
export type Snapshot = {
    week: number; source_week: number; chip: string | null; bank: number | null;
    free_transfers: number | null;
    weeks: number[]; page_size: number; players: Player[];
    fixtures: Record<string, Record<number, {text: string; difficulty: number}[]>>;
    picks: {element: number; is_captain: boolean; is_vice_captain: boolean}[];
};

// Each slot retains its original owner even when the lineup is rearranged.
export type Draft = {ids: number[]; order: number[]; captain: number; vice: number};
export type Market = Record<number, Player>;
export type Prices = Record<number, number>;

export function initial(picks: Snapshot["picks"]): Draft {
    const ids = picks.map(p => p.element);
    return {ids, order: ids.map((_, i) => i),
        captain: picks.findIndex(p => p.is_captain), vice: picks.findIndex(p => p.is_vice_captain)};
}

export function assign(plan: Draft, role: "captain" | "vice", slot: number): Draft {
    const other = role === "captain" ? "vice" : "captain";
    return {...plan, [role]: slot, [other]: plan[other] === slot ? plan[role] : plan[other]};
}

export function swap(plan: Draft, a: number, b: number, market: Market): Draft | null {
    if (a === b) return null;
    const exchange = (i: number) => i === a ? b : i === b ? a : i;
    const order = plan.order.map(exchange);
    const positions = order.slice(0, 11).map(i => market[plan.ids[i]].position);
    const count = (pos: number) => positions.filter(p => p === pos).length;
    if (count(1) !== 1 || count(2) < 3 || count(3) < 2 || count(4) < 1) return null;
    if (market[plan.ids[order[11]]].position !== 1) return null;
    const keep = (i: number) => order.indexOf(i) < 11 ? i : exchange(i);
    return {...plan, order, captain: keep(plan.captain), vice: keep(plan.vice)};
}

export function balance(original: Draft, plan: Draft, market: Market, bank: number, sales: Prices) {
    const sold = original.ids.filter(id => !plan.ids.includes(id));
    const bought = plan.ids.filter(id => !original.ids.includes(id));
    return {
        remaining: bank + sold.reduce((n, id) => n + (sales[id] ?? market[id].now_cost), 0)
            - bought.reduce((n, id) => n + market[id].now_cost, 0),
        transfers: bought.length,
    };
}

export function replace(plan: Draft, slot: number, id: number): Draft {
    return {...plan, ids: plan.ids.map((old, i) => i === slot ? id : old)};
}

export function allowed(plan: Draft, slot: number, p: Player, market: Market) {
    return !plan.ids.includes(p.id) && market[plan.ids[slot]].position === p.position &&
        plan.ids.filter((id, i) => i !== slot && market[id].team === p.team).length < 3;
}

export function score(plan: Draft, market: Market, field: "prediction" | "ep_next", hit = 0) {
    let total = -hit * 100;
    for (const slot of plan.order.slice(0, 11)) {
        const points = market[plan.ids[slot]][field];
        if (points == null) return null;
        total += Math.round(points * 100) * (plan.captain === slot ? 2 : 1);
    }
    return total / 100;
}
