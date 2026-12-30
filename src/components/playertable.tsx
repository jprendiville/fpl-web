// src/components/playertable.tsx
import type React from "react";
import { useState } from "react";
import { RiInformation2Line } from "react-icons/ri";
import QueryError from "./query-error";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { statusColumn } from "../lib/columns";
import { playerHistory } from "../features/players/player-history";
import { api } from "../lib/api";
import {
    type ColumnMap,
    buildColumnsOnly,
    configFor,
    headerLabel,
    autoAlign,
    formatCell,
} from "../lib/columns";
import "../styles/global.css";
import "../styles/table.css";
import { FREEZE_KEYS, COL_WIDTH_CLASS } from "../features/players/player-utils";
import { usePlayerParams } from "../features/players/player-params";
import { pageCount, type DRFPage } from "../lib/pagination";
import PaginationBar from "./paginationbar";
import { getFdrColors } from "../features/teams/team-utils";
import { usePlayerOptions, useStatusOptions } from "../features/players/use-player-options";
import PlayerHistoryModal from "../pages/players/player-history";

type AnyRow = Record<string, unknown> & {
    next_games?: {event: number; opponents?: {color: number; text: string}}[];
};


const FDR_COLORS = getFdrColors();

interface PlayerTableProps {
    endpoint: string;
    title: string;
    columnsToShow: string[];
    columnOverrides?: ColumnMap;
}

export default function PlayerTable({
                                        endpoint,
                                        title,
                                        columnsToShow,
                                        columnOverrides = {},
                                    }: PlayerTableProps) {
    const {
        page,
        fType,
        fTeam,
        fStatus,
        fMaxPriceUi,
        fMaxCostTenths,
        setParam,
        goPage,
        goFirst,
        goLast,
        clearFilters,
    } = usePlayerParams();

    // ---- Data: players list ----
    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ["players", endpoint, page, fType, fTeam, fStatus, fMaxPriceUi],
        queryFn: async (): Promise<DRFPage<AnyRow>> => {
            const resp = await api.get(endpoint, {
                params: {
                    page,
                    ...(fType ? { player_type: fType } : {}),
                    ...(fTeam ? { player_team: fTeam } : {}),
                    ...(fStatus ? { status: fStatus } : {}),
                    ...(Number.isFinite(fMaxCostTenths) ? { max_cost: fMaxCostTenths } : {}),
                },
            });
            return resp.data;
        },
        placeholderData: keepPreviousData,
    });

    const rows = data?.results ?? [];

    const statusOptions = useStatusOptions();

    // ---- Add status column override ----
    const mergedOverrides: ColumnMap = {
        ...columnOverrides,
        status: statusColumn,

    };

    // Build columns strictly from whitelist
    const { columns } = buildColumnsOnly(
        rows,
        columnsToShow,
        mergedOverrides,
        { keepMissing: true }
    );

    // ---- Data: upcoming events ----
    const { data: events } = useQuery({
        queryKey: ["upcoming-events"],
        queryFn: async (): Promise<{id: number; deadline_time: string}[]> => {
            const r = await api.get<{id: number; deadline_time: string}[]>("/events/upcoming/");
            return r.data;
        },
        staleTime: 5 * 60 * 1000,
    });

    const { teamOptions, typeOptions } = usePlayerOptions();

    // ---- Pagination calculations ----
    const totalPages = pageCount(data);

    const canGoPrev = page > 1 && !isLoading;
    const canGoNext =
        !isLoading && (typeof totalPages === "number" ? page < totalPages : !!data?.next);
    const canGoFirst = canGoPrev;
    const canGoLast = typeof totalPages === "number" && page < totalPages && !isLoading;

    // ---- Player history modal ----
    const [hist, setHist] = useState<ReturnType<typeof playerHistory> | null>(null);
    function openHistory(row: AnyRow) {
        setHist(playerHistory(row));
    }

    return (
        <main className="mx-auto max-w-6xl px-4 page--compact">
            {/* Toolbar */}
            <div className="page-toolbar" role="region" aria-label="Players filters">
                <h1 className="page-title">{title}</h1>

                <div className="filters-row">
                    {/* Position */}
                    <label>
                        <span style={{ fontSize: 12, color: "#374151" }}>Position</span>
                        <select
                            value={fType}
                            onChange={(e) => setParam("player_type", e.target.value || undefined)}
                            style={selectStyle}
                        >
                            <option value="">All</option>
                            {typeOptions.map((o) => (
                                <option key={o.id} value={o.id}>
                                    {o.label}
                                </option>
                            ))}
                        </select>
                    </label>

                    {/* Team */}
                    <label>
                        <span style={{ fontSize: 12, color: "#374151" }}>Team</span>
                        <select
                            value={fTeam}
                            onChange={(e) => setParam("player_team", e.target.value || undefined)}
                            style={selectStyle}
                        >
                            <option value="">All</option>
                            {teamOptions.map((o) => (
                                <option key={o.id} value={o.id}>
                                    {o.label}
                                </option>
                            ))}
                        </select>
                    </label>

                    {/* Status */}
                    <label>
                        <span style={{ fontSize: 12, color: "#374151" }}>Status</span>
                        <select
                            value={fStatus}
                            onChange={(e) => setParam("status", e.target.value || undefined)}
                            style={selectStyle}
                        >
                            <option value="">All</option>
                            {statusOptions.map((o) => (
                                <option key={o.id} value={o.id}>
                                    {o.label}
                                </option>
                            ))}
                        </select>
                    </label>

                    {/* Max price */}
                    <label>
                        <span style={{ fontSize: 12, color: "#374151" }}>Max price (m)</span>
                        <input
                            type="number"
                            step="0.1"
                            min="3.5"
                            value={fMaxPriceUi}
                            onChange={(e) =>
                                setParam("max_cost", e.target.value ? e.target.value : undefined)
                            }
                            placeholder="e.g. 6.5"
                            style={inputStyle}
                        />
                    </label>

                    {/* Clear */}
                    <button onClick={clearFilters} style={btnStyle}>
                        Clear filters
                    </button>
                </div>
            </div>

            {/* ---- Table ---- */}
            <div className="table-wrap">
                <div className="table-scroll">
                    <table className="data">
                        <thead className="sr-only-thead">
                        <tr>
                            {columns.map((c) => (
                                <th key={c}>{headerLabel(c, mergedOverrides)}</th>
                            ))}
                        </tr>
                        </thead>

                        <tbody>
                        {/* Fake sticky header */}
                        <tr className="fake-header">
                            {columns.map((c) => {
                                const cfg = configFor(c, mergedOverrides);
                                const align = cfg.align ?? autoAlign(rows[0]?.[c]);
                                const alignCls =
                                    align === "right"
                                        ? "num"
                                        : align === "center"
                                            ? "center"
                                            : "";

                                const i = FREEZE_KEYS.findIndex(key => key === c);
                                const freeze = i >= 0 ? `freeze-${i}` : "";
                                const widthCls = COL_WIDTH_CLASS[c] || "";

                                return (
                                    <td
                                        key={c}
                                        className={["fake-th", alignCls, freeze, widthCls]
                                            .join(" ")
                                            .trim()}
                                    >
                                        {headerLabel(c, mergedOverrides)}
                                    </td>
                                );
                            })}

                            {/* Event headers */}
                            {events?.map((ev) => {
                                const d = new Date(ev.deadline_time);
                                const day = d.getDate();
                                const month = d.toLocaleString("en-GB", { month: "short" });
                                const time = d.toLocaleTimeString("en-GB", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                    hour12: false,
                                });

                                return (
                                    <td key={`ev-${ev.id}`} className="fake-th center">
                                        <div>{`Gameweek ${ev.id}`}</div>
                                        <div className="fake-th center">
                                            {day} {month} {time}
                                        </div>
                                    </td>
                                );
                            })}
                        </tr>

                        {/* Data rows */}
                        {rows.map((row, idx) => (
                            <tr key={idx}>
                                {columns.map((c) => {
                                    const cfg = configFor(c, mergedOverrides);
                                    const v = (row as AnyRow)[c];
                                    const align = cfg.align ?? autoAlign(v);
                                    const alignCls =
                                        align === "right"
                                            ? "num"
                                            : align === "center"
                                                ? "center"
                                                : "";
                                    const rendered = cfg.format ? cfg.format(v) : formatCell(v);

                                    const i = FREEZE_KEYS.findIndex(key => key === c);
                                    const freeze = i >= 0 ? `freeze-${i}` : "";
                                    const widthCls = COL_WIDTH_CLASS[c] || "";

                                    if (c === "history") {
                                        return (
                                            <td
                                                key={c}
                                                className={[alignCls, freeze, widthCls]
                                                    .join(" ")
                                                    .trim()}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => openHistory(row)}
                                                    title="View history"
                                                    aria-label={`View history for ${(row["web_name"] as string) || "player"}`}
                                                    className="btn-history"
                                                >
                                                    <RiInformation2Line size={18} />
                                                </button>

                                            </td>
                                        );
                                    }

                                    return (
                                        <td
                                            key={c}
                                            className={[alignCls, freeze, widthCls]
                                                .join(" ")
                                                .trim()}
                                        >
                                            {rendered}
                                        </td>
                                    );
                                })}

                                {/* Next games */}
                                {events?.map((ev) => {
                                    const nextGames = row.next_games ?? [];
                                    const ng = nextGames.find((g) => g.event === ev.id);
                                    const opp = ng?.opponents;

                                    const bg =
                                        opp ? FDR_COLORS[opp.color as number] || "transparent" : "transparent";

                                    return (
                                        <td
                                            key={`ng-${row["id"]}-${ev.id}`}
                                            className="center"
                                            style={{ backgroundColor: bg }}
                                        >
                                            {opp ? opp.text : ""}
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}

                        {!rows.length && (
                            <tr>
                                <td
                                    colSpan={columns.length + (events?.length || 0)}
                                    style={{ padding: 16 }}
                                >
                                    {isLoading ? "Loading…" : isError ? <QueryError retry={refetch}/> : "No results"}
                                </td>
                            </tr>
                        )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Pagination */}
            <PaginationBar
                page={page}
                totalPages={typeof totalPages === "number" ? totalPages : undefined}
                canGoFirst={canGoFirst}
                canGoPrev={canGoPrev}
                canGoNext={canGoNext}
                canGoLast={canGoLast}
                onFirst={goFirst}
                onPrev={() => goPage(Math.max(1, page - 1))}
                onNext={() => goPage(page + 1)}
                onLast={() => goLast(totalPages)}
            />

            {/* History modal */}
            <PlayerHistoryModal
                open={!!hist}
                onClose={() => setHist(null)}
                playerId={hist?.id ?? 0}
                summary={hist?.summary}
            />
        </main>
    );
}

/* ---------- helpers & local styles ---------- */
const selectStyle: React.CSSProperties = {
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: "6px 10px",
    fontSize: 13,
    background: "var(--bg)",
};
const inputStyle = selectStyle;

const btnStyle: React.CSSProperties = {
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: "6px 10px",
    fontSize: 13,
    background: "var(--bg)",
    cursor: "pointer",
};
