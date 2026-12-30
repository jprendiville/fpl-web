import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "../../lib/api";
import "./admin-actions.css";

const actions = {
    "refresh-all": ["Refresh all FPL data", "Update teams, fixtures, gameweeks, players and their histories."],
    "refresh-players": ["Refresh players", "Update player data and histories without refreshing fixtures."],
    "rebuild-current": ["Rebuild current predictions", "Replace predictions for the current gameweek."],
    "rebuild-all": ["Rebuild all predictions", "Replace predictions for every completed gameweek and the current one. This can take several minutes."],
};
type Action = keyof typeof actions;
type Run = {
    id: number;
    action: Action;
    status: "running" | "success" | "partial" | "failed";
    message: string;
    details: string[];
    started: string;
};
const labels = { running: "Running", success: "Complete", partial: "Partially complete", failed: "Failed" };
const endpoint = "/settings/admin-actions/";
const key = ["admin-actions"];

export default function AdminActionsPage() {
    const client = useQueryClient();
    const lastRun = useRef<number | null>(null);
    const status = useQuery({
        queryKey: key,
        queryFn: async () => (await api.get<Run | null>(endpoint)).data || null,
        retry: false,
        refetchInterval: query => query.state.data?.status === "running" ? 2500 : false,
        refetchOnWindowFocus: true,
    });
    const run = status.data;
    const start = useMutation({
        mutationFn: async (action: Action) => (await api.post<Run>(endpoint, { action })).data,
        onSuccess: data => client.setQueryData(key, data),
        onError: () => { void status.refetch(); },
    });
    useEffect(() => {
        if (run?.status === "running") lastRun.current = run.id;
        else if (run && lastRun.current === run.id) {
            lastRun.current = null;
            void client.invalidateQueries({ predicate: q => q.queryKey[0] !== key[0] });
        }
    }, [client, run]);

    const conflict = isAxiosError(start.error) && start.error.response?.status === 409;
    const busy = start.isPending || run?.status === "running";
    return (
        <main className="admin-actions">
            <h1>Admin actions</h1>
            {status.isError ? <p role="alert">Cannot check action status. <button className="btn" onClick={() => status.refetch()}>Retry</button></p>
            : status.isPending ? <p>Checking action status…</p> : <>
                <p>Run one action at a time. You can leave this page and return to check progress.</p>
                {start.isError && !conflict && <p role="alert">Couldn’t confirm the request. Check the latest run before retrying.</p>}
                {run && <section role="status" className="run-result" data-state={run.status}>
                    <strong>{actions[run.action][0]} · {labels[run.status]}</strong>
                    <time dateTime={run.started}>Started {new Date(run.started).toLocaleString()}</time>
                    {run.status === "running" && <progress aria-label="Action in progress" />}
                    <div>{run.message}</div>
                    {!!run.details.length && <div>{run.details.join(", ")}</div>}
                </section>}
                {(["Data refresh", "Predictions"] as const).map((group, index) =>
                    <section key={group}>
                        <h2>{group}</h2>
                        {(Object.keys(actions) as Action[]).filter(id => id.startsWith(index ? "rebuild" : "refresh")).map(id =>
                            <div className="action-row" key={id}>
                                <div><strong>{actions[id][0]}</strong><p>{actions[id][1]}</p></div>
                                <button className="btn" disabled={busy} aria-label={actions[id][0]}
                                        onClick={() => start.mutate(id)}>
                                    {busy && (start.isPending ? start.variables : run?.action) === id ? "Running…" : "Run"}
                                </button>
                            </div>
                        )}
                    </section>
                )}
            </>}
        </main>
    );
}
