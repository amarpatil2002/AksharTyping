import { ArrowRight, RotateCcw, Target, TrendingUp } from "lucide-react";

import type { PracticeResult } from "../types";

interface Props {
  result: PracticeResult;
  heading?: string;
  onRetry?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  onPracticeMissed?: () => void;
}

export function ResultPanel({
  result,
  heading = "Latest Practice Report",
  onRetry,
  onNext,
  nextLabel = "Next Stage",
  onPracticeMissed,
}: Props) {
  const tiles = [
    { label: "Net WPM", value: result.netWpm, highlight: true },
    { label: "Gross WPM", value: result.grossWpm },
    { label: "Accuracy", value: `${result.accuracy}%` },
    { label: "KDPH", value: result.kdph.toLocaleString() },
    { label: "Keystrokes", value: result.totalTyped },
    { label: "Errors / Backspaces", value: `${result.errorCount} / ${result.backspaceCount}` },
  ];
  const maxWpm = Math.max(40, ...result.timeline.map((p) => p.wpm));

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-4 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700">
              {heading}
            </span>
            <span className="text-xs text-slate-400">
              {new Date(result.createdAt).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          <h2 className="mt-1 text-2xl font-black text-slate-900">{result.title}</h2>
          <p className="text-xs text-slate-500">
            {result.langLabel} • {result.layoutName} • {result.modeLabel}
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-2.5">
          <div className="flex items-center gap-1 text-2xl text-amber-400">
            {[1, 2, 3].map((s) => (
              <span key={s} className={s <= result.stars ? "opacity-100" : "opacity-25"}>
                ★
              </span>
            ))}
          </div>
          <div>
            <div className="text-xs font-bold text-indigo-950">
              {result.stars === 3 ? "Mastery!" : result.stars === 2 ? "Good work" : "Keep going"}
            </div>
            <div className="text-xs text-indigo-700">{result.elapsedSeconds}s duration</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map((t) => (
          <div
            key={t.label}
            className={`rounded-xl border p-3.5 ${
              t.highlight
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-200/80 bg-slate-50 text-slate-900"
            }`}
          >
            <div
              className={`text-xs font-bold uppercase tracking-wider ${
                t.highlight ? "text-indigo-100" : "text-slate-400"
              }`}
            >
              {t.label}
            </div>
            <div className="mt-1 text-2xl font-black">{t.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 pt-2 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <TrendingUp className="h-4 w-4 text-indigo-600" />
              <span>Speed Consistency Timeline (WPM)</span>
            </div>
            <span className="text-xs text-slate-400">5-sec snapshots</span>
          </div>
          <div className="flex h-32 items-end gap-2 overflow-x-auto px-2 pt-4">
            {result.timeline.map((p, i) => (
              <div key={i} className="flex h-full min-w-[24px] flex-1 flex-col items-center justify-end gap-1">
                <span className="text-xs font-bold text-indigo-700">{p.wpm}</span>
                <div
                  style={{ height: `${Math.max(15, Math.round((p.wpm / maxWpm) * 100))}%` }}
                  className="w-full max-w-[34px] rounded-t-lg bg-indigo-500/90"
                />
                <span className="text-xs text-slate-400">{p.sec}s</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50 p-4 lg:col-span-5">
          <div>
            <div className="mb-2 text-xs font-bold text-slate-800">Top Missed Characters</div>
            {result.missed.length === 0 ? (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
                Zero character errors recorded in this session!
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {result.missed.slice(0, 6).map((m, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-bold text-slate-900">{m.expected}</span>
                    <span className="text-slate-400">→</span>
                    <span className="font-bold text-rose-600">{m.actual}</span>
                    <span className="text-xs text-slate-400">({m.count}×)</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {onPracticeMissed && result.weakChars.length > 0 && (
            <button
              type="button"
              onClick={onPracticeMissed}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
            >
              <Target className="h-4 w-4" />
              <span>Practice Missed Keys Now</span>
            </button>
          )}
        </div>
      </div>

      {(onRetry || onNext) && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
              Try Again
            </button>
          )}
          {onNext && (
            <button
              type="button"
              onClick={onNext}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              {nextLabel}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
