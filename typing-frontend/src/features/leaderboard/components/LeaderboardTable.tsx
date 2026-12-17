import { useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Navigation,
} from "lucide-react";
import { DeltaArrow, num } from "./Metrics";
import { getInitials } from "./TopThree";
import type {
  LeaderboardData,
  LeaderboardEntry,
  Sort,
  SortField,
} from "../types/leaderboard";

const COLUMNS: [SortField, string][] = [
  ["rank", "Rank"],
  ["candidate", "Candidate"],
  ["wpm", "WPM"],
  ["kdph", "KDPH"],
  ["keystrokes", "Keystrokes"],
  ["accuracy", "Accuracy"],
  ["mistakes", "Mistakes"],
];

const value: Record<SortField, (r: LeaderboardEntry) => string | number> = {
  rank: (r) => r.rank,
  candidate: (r) => r.candidate.name.toLowerCase(),
  wpm: (r) => r.speed.wpm,
  kdph: (r) => r.speed.kdph,
  keystrokes: (r) => r.keystrokes.typed,
  accuracy: (r) => r.accuracy,
  mistakes: (r) => r.mistakes.total,
};

const muted = "text-[rgb(var(--lb-muted))]";
const pageButton =
  "inline-flex items-center gap-1 rounded-lg border border-[rgb(var(--lb-border))] bg-[rgb(var(--lb-card))] px-2.5 py-1.5 font-medium shadow-sm disabled:opacity-40";

interface Props {
  data: LeaderboardData;
  sort: Sort;
  onSort: (field: SortField) => void;
  onSelect: (entry: LeaderboardEntry) => void;
  onPageChange: (page: number) => void;
}

export default function LeaderboardTable({
  data,
  sort,
  onSort,
  onSelect,
  onPageChange,
}: Props) {
  const myRow = useRef<HTMLTableRowElement>(null);
  const { pagination, myRank } = data;

  const rows = [...data.leaderboard].sort((a, b) => {
    const x = value[sort.field](a);
    const y = value[sort.field](b);
    const result = x < y ? -1 : x > y ? 1 : 0;
    return sort.asc ? result : -result;
  });

  return (
    <section className="overflow-hidden rounded-2xl border border-[rgb(var(--lb-border))] bg-[rgb(var(--lb-card))] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[rgb(var(--lb-border))] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[rgb(var(--lb-accent))]" />
          <span
            className={`rounded-full bg-[rgb(var(--lb-soft))] px-2 py-0.5 text-[11px] font-semibold ${muted}`}
          >
            {rows.length} / {pagination.total} Candidates
          </span>
        </div>
        <div className="flex items-center gap-3">
          {myRank && rows.some((r) => r.isMe) && (
            <button
              onClick={() =>
                myRow.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "center",
                })
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-[rgb(var(--lb-accent)/0.1)] px-2.5 py-1 text-xs font-semibold text-[rgb(var(--lb-accent))] hover:bg-[rgb(var(--lb-accent)/0.2)]"
            >
              <Navigation className="h-3.5 w-3.5" /> Jump to My Rank (#
              {myRank.rank})
            </button>
          )}
          <span className={`hidden text-xs sm:inline ${muted}`}>
            Click any column header to sort
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-[rgb(var(--lb-border))] text-left text-sm">
          <thead
            className={`bg-[rgb(var(--lb-soft))] text-[11px] uppercase tracking-wider ${muted}`}
          >
            <tr>
              {COLUMNS.map(([field, label], i) => {
                const active = sort.field === field;
                const Icon = !active
                  ? ArrowUpDown
                  : sort.asc
                    ? ArrowUp
                    : ArrowDown;
                return (
                  <th key={field} className="px-4 py-3">
                    <button
                      onClick={() => onSort(field)}
                      className={`flex w-full items-center gap-1 font-semibold hover:text-[rgb(var(--lb-accent))] ${i > 1 ? "justify-end" : ""} ${active ? "text-[rgb(var(--lb-accent))]" : ""}`}
                    >
                      {label}
                      <Icon
                        className={
                          active ? "h-3.5 w-3.5" : "h-3 w-3 opacity-50"
                        }
                      />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgb(var(--lb-border))]">
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={COLUMNS.length}
                  className={`px-4 py-12 text-center ${muted}`}
                >
                  No candidates yet.
                </td>
              </tr>
            )}
            {rows.map((row) => (
              <tr
                key={`${row.rank}-${row.candidate.name}`}
                ref={row.isMe ? myRow : null}
                onClick={() => onSelect(row)}
                className={`cursor-pointer transition-colors ${
                  row.isMe
                    ? "border-l-4 border-l-[rgb(var(--lb-accent))] bg-[rgb(var(--lb-accent)/0.08)] ring-1 ring-inset ring-[rgb(var(--lb-accent)/0.25)] hover:bg-[rgb(var(--lb-accent)/0.14)]"
                    : "hover:bg-[rgb(var(--lb-soft))]"
                }`}
              >
                <td className="px-4 py-3.5">
                  <span
                    className={`inline-flex h-7 min-w-[2.2rem] items-center justify-center rounded-full text-xs font-extrabold ${
                      row.isMe
                        ? "bg-[rgb(var(--lb-accent))] text-white"
                        : row.rank === 1
                          ? "bg-amber-500/15 text-amber-600"
                          : row.rank === 2
                            ? "bg-slate-500/15 text-[rgb(var(--lb-muted))]"
                            : `bg-[rgb(var(--lb-soft))] ${muted}`
                    }`}
                  >
                    #{row.rank}
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--lb-accent)/0.1)] text-xs font-bold text-[rgb(var(--lb-accent))]">
                      {getInitials(row.candidate.name)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold capitalize">
                          {row.candidate.name}
                        </span>
                        {row.isMe && (
                          <span className="rounded bg-[rgb(var(--lb-accent))] px-1.5 py-0.5 text-[9px] font-bold text-white">
                            YOU
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                  <div className="font-extrabold text-[rgb(var(--lb-accent))]">{row.speed.wpm.toFixed(2)}</div>
                  <div><DeltaArrow value={row.lastTestTrend?.wpmDelta} /></div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                  <div className="font-semibold">{num(row.speed.kdph)}</div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                  <div className="font-semibold">{num(row.keystrokes.typed)}</div>
                  <div><DeltaArrow value={row.lastTestTrend?.keystrokesDelta} /></div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                  <div className="font-bold">{row.accuracy.toFixed(2)}%</div>
                  <div><DeltaArrow value={row.lastTestTrend?.accuracyDelta} suffix="%" /></div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right tabular-nums">
                  <div className="">
                    <span className="font-bold text-rose-600">{num(row.mistakes.total)}</span>
                    <span className={`ml-1 text-[10px] ${muted}`}>
                      ({num(row.mistakes.full)}F / {num(row.mistakes.half)}H)
                    </span>
                  </div>
                  <div><DeltaArrow value={row.lastTestTrend?.mistakesDelta} invert /></div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[rgb(var(--lb-border))] px-5 py-3.5 text-xs">
        <span className={muted}>
          Page {pagination.page} of {pagination.totalPages} • {pagination.total}{" "}
          total candidates
        </span>
        <div className="flex items-center gap-1.5">
          <button
            disabled={!pagination.hasPreviousPage}
            onClick={() => onPageChange(pagination.page - 1)}
            className={pageButton}
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[rgb(var(--lb-accent))] font-bold text-white">
            {pagination.page}
          </span>
          <button
            disabled={!pagination.hasNextPage}
            onClick={() => onPageChange(pagination.page + 1)}
            className={pageButton}
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
