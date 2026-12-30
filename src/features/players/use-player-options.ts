import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { normalizeToPage } from "../teams/team-utils";

type Team = { id: number; name: string; short_name: string };
type Position = { id: number; singular_name: string; singular_name_short: string };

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
