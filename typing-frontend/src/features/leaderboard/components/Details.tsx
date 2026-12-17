import { useEffect } from "react";
import { AlertCircle, Award, CheckCircle2, Keyboard, Target, X, Zap } from "lucide-react";
import { MetricBox, muted, num } from "./Metrics";
import { getInitials } from "./TopThree";
import type { LeaderboardEntry } from "../types/leaderboard";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function Metrics({ entry }: { entry: LeaderboardEntry }) {
  const { speed, mistakes, keystrokes, lastTestTrend: trend } = entry;
  return (
    <>
      <MetricBox label="Net Speed" value={speed.wpm.toFixed(2)} sub={entry.unit} delta={trend?.wpmDelta} icon={Zap} />
      <MetricBox label="Accuracy" value={`${entry.accuracy.toFixed(2)}%`} delta={trend?.accuracyDelta} suffix="%" icon={Target} />
      <MetricBox label="KDPH" value={num(speed.kdph)} icon={Keyboard} />
      <MetricBox label="Keystrokes" value={num(keystrokes.typed)} sub={`${num(keystrokes.aligned)} Aligned / ${num(keystrokes.errors)} Err`} delta={trend?.keystrokesDelta} icon={Keyboard} />
      <MetricBox label="Mistakes" value={num(mistakes.total)} sub={`${num(mistakes.full)} Full / ${num(mistakes.half)} Half`} delta={trend?.mistakesDelta} invert icon={AlertCircle} />
    </>
  );
}

/** "My Rank" tab. */
export function MyRankCard({ entry }: { entry: LeaderboardEntry }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[rgb(var(--lb-border))] bg-[rgb(var(--lb-card))] shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 p-6 text-white">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-xl font-black">
            #{entry.rank}
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold capitalize">
              {entry.candidate.name}
              <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-[10px]">YOU</span>
            </h2>
            <p className="text-xs text-indigo-100">
              Attempts: {entry.attemptCount} • {formatDate(entry.achievedAt)}
            </p>
          </div>
        </div>
        <span className="flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold">
          <CheckCircle2 className="h-4 w-4 text-emerald-300" /> Official Standing
        </span>
      </div>
      <div className="grid grid-cols-2 gap-4 p-6 sm:grid-cols-3 lg:grid-cols-5">
        <Metrics entry={entry} />
      </div>
    </section>
  );
}

/** Slide-over panel for a clicked candidate. */
export function DetailDrawer({
  entry,
  onClose,
}: {
  entry: LeaderboardEntry;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const rows = [
    ["Attempts", String(entry.attemptCount)],
    ["Penalised mistakes", num(entry.mistakes.penalised)],
    ["Ignored mistakes", num(entry.mistakes.ignored)],
    ["Achieved At", formatDate(entry.achievedAt)],
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div onClick={onClose} className="fixed inset-0 bg-slate-950/60" />
      <aside className="relative flex h-full w-full max-w-lg flex-col border-l border-[rgb(var(--lb-border))] bg-[rgb(var(--lb-card))] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[rgb(var(--lb-border))] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[rgb(var(--lb-accent))] text-sm font-extrabold text-white">
              {getInitials(entry.candidate.name)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold capitalize">
                  {entry.candidate.name}
                </h3>
                {entry.isMe && (
                  <span className="rounded bg-[rgb(var(--lb-accent))] px-1.5 py-0.5 text-[9px] font-bold text-white">
                    YOU
                  </span>
                )}
              </div>
              <p className={`text-xs ${muted}`}>Rank #{entry.rank}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 hover:bg-[rgb(var(--lb-soft))]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <Metrics entry={entry} />
          </div>
          <div className="space-y-2.5 rounded-xl border border-[rgb(var(--lb-border))] bg-[rgb(var(--lb-soft))] p-4">
            <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[rgb(var(--lb-accent))]">
              <Award className="h-4 w-4" /> Attempt Details
            </h4>
            {rows.map(([label, text]) => (
              <div key={label} className="flex justify-between">
                <span className={muted}>{label}</span>
                <span className="font-medium">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
