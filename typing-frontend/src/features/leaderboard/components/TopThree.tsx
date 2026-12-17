import { Crown, Medal } from "lucide-react";
import { num } from "./Metrics";
import type { LeaderboardEntry } from "../types/leaderboard";

export const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

const STYLES = [
  {
    ring: "ring-2 ring-amber-400/70",
    badge:
      "bg-gradient-to-br from-amber-400 via-yellow-500 to-amber-600 text-white shadow-amber-500/30",
  },
  {
    ring: "ring-1 ring-slate-400/50",
    badge:
      "bg-gradient-to-br from-slate-300 via-slate-400 to-slate-500 text-white shadow-slate-500/20",
  },
  {
    ring: "ring-1 ring-orange-300/60",
    badge:
      "bg-gradient-to-br from-orange-400 to-amber-700 text-white shadow-orange-500/20",
  },
];

interface Props {
  entries: LeaderboardEntry[];
  onSelect: (entry: LeaderboardEntry) => void;
}

export default function TopThree({ entries, onSelect }: Props) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {entries.map((c) => {
        const style = STYLES[c.rank - 1] ?? STYLES[2];
        return (
          <div
            key={`${c.rank}-${c.candidate.name}`}
            onClick={() => onSelect(c)}
            className={`relative cursor-pointer overflow-hidden rounded-2xl border border-[rgb(var(--lb-border))] bg-[rgb(var(--lb-card))] p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg ${style.ring}`}
          >
            {c.rank === 1 && (
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-300 via-yellow-500 to-amber-400" />
            )}

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-sm ${style.badge}`}>
                  {c.rank === 1 ? <Crown className="h-5 w-5" /> : <Medal className="h-5 w-5" />}
                </div>
                <h3 className="font-bold capitalize">{c.candidate.name}</h3>
                {c.isMe && (
                  <span className="rounded bg-[rgb(var(--lb-accent))] px-1.5 py-0.5 text-[9px] font-bold text-white">YOU</span>
                )}
              </div>
              <span className="text-xs font-extrabold text-[rgb(var(--lb-muted))]">#{c.rank}</span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[rgb(var(--lb-border))] pt-3 text-center">
              {[
                [c.unit, c.speed.wpm.toFixed(1), "text-[rgb(var(--lb-accent))]"],
                ["Accuracy", `${c.accuracy.toFixed(1)}%`, ""],
                ["Mistakes", num(c.mistakes.total), "text-rose-500"],
              ].map(([label, text, color]) => (
                <div key={label}>
                  <p className="text-[10px] uppercase tracking-wider text-[rgb(var(--lb-muted))]">{label}</p>
                  <p className={`text-sm font-extrabold tabular-nums ${color}`}>{text}</p>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
