import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { normalizeToPage } from "../teams/team-utils";

type Team = { id: number; name: string; short_name: string };
type Position = { id: number; singular_name: string; singular_name_short: string };

type Status = {status: string; description: string; colour: string};

export function useStatusOptions() {
    const {data} = useQuery({
        queryKey: ["player-status-options"],
        queryFn: async () => (await api.get<Status[]>("/settings/player-status/")).data,
        staleTime: 300000,
    });
    return (data ?? []).map(s => ({
        id: s.status,
        label: s.description || s.status.toUpperCase(),
        colour: s.colour,
    }));
}

export function usePlayerOptions() {
    const teams = useQuery({
        queryKey: ["teams-options"],
        queryFn: async () => normalizeToPage<Team>((await api.get("/teams/")).data),
        staleTime: 300000,
    });
    const types = useQuery({
        queryKey: ["types-options"],
        queryFn: async () => normalizeToPage<Position>((await api.get("/element-types/")).data),
        staleTime: 300000,
    });
    return {
        teamOptions: (teams.data?.results ?? []).map(t => ({ id: t.id, label: t.name || t.short_name })),
        typeOptions: (types.data?.results ?? []).map(t => ({ id: t.id, label: t.singular_name || t.singular_name_short })),
    };
}
