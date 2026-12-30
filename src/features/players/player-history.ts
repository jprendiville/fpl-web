import type { PlayerSummary } from "../../pages/players/player-history";

type PlayerRow = Record<string, unknown> & Omit<PlayerSummary, "team" | "type"> & {
    web_name?: string;
    team?: {short_name?: string; name?: string};
    type?: {singular_name_short?: string; singular_name?: string};
};

export function playerHistory(row: PlayerRow): {id: number; summary: PlayerSummary} {
    return {
        id: Number(row.id),
        summary: {
            name: row.web_name ?? "",
            team: row.team?.short_name || row.team?.name || "",
            type: row.type?.singular_name_short || row.type?.singular_name || "",
            now_cost: row.now_cost,
            total_points: row.total_points,
            form: row.form,
            vapm: row.vapm,
            ep_next: row.ep_next,
        },
    };
}
