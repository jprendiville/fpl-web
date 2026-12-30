import {useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {api} from "../../lib/api";

// Only submitted URL parameters drive squad and league queries.
export function useManagerInput(submitted: string, single = false) {
    const [edit, setEdit] = useState<{source: string; value: string}>();
    const {data} = useQuery({
        queryKey: ["manager-defaults"],
        queryFn: async () => (await api.get<{manager_ids: string[]}>("/managers/defaults/")).data,
        enabled: !submitted,
        staleTime: 300000,
        retry: false,
    });
    const ids = data?.manager_ids ?? [];
    const preset = single ? ids[0] ?? "" : ids.join(",");
    const input = edit?.source === submitted ? edit.value : submitted || preset;
    return {
        input,
        setInput: (value: string) => setEdit({source: submitted, value}),
        clearInput: () => setEdit({source: "", value: ""}),
    };
}
