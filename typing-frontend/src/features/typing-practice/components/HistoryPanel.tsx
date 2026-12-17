import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";

import { LANGUAGES } from "../data/languages";
import type { PracticeResult } from "../types";
import { clearHistory, loadHistory } from "../utils/storage";
import { ResultPanel } from "./ResultPanel";

export function HistoryPanel() {
  const [items, setItems] = useState<PracticeResult[]>(() => loadHistory());
  const [filter, setFilter] = useState("all");
  const [inspected, setInspected] = useState<PracticeResult | null>(null);

  const rows = useMemo(
    () => items.filter((i) => filter === "all" || i.langKey === filter),
    [items, filter],
  );

  return (
    <div className="space-y-6">
      {inspected && <ResultPanel result={inspected} heading="Session Report" />}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900">
              Local Practice History ({items.length})
            </h3>
            <p className="text-xs text-slate-500">
              Calculated in your browser and stored on this device only.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold"
            >
              <option value="all">All Languages</option>
              {LANGUAGES.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label}
                </option>
              ))}
            </select>

            {items.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm("Delete all local practice history?")) return;
                  clearHistory();
                  setItems([]);
                  setInspected(null);
                }}
                className="flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No sessions yet. Finish any practice drill to record your stats.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 uppercase tracking-wider text-slate-400">
                  <th className="px-3 py-2.5">Date / Mode</th>
                  <th className="px-3 py-2.5">Language & Layout</th>
                  <th className="px-3 py-2.5">Lesson</th>
                  <th className="px-3 py-2.5">Net WPM</th>
                  <th className="px-3 py-2.5">Accuracy</th>
                  <th className="px-3 py-2.5">KDPH</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((item) => (
                  <tr key={item.id} className="transition hover:bg-slate-50/80">
                    <td className="px-3 py-3">
                      <div className="font-bold text-slate-800">{item.modeLabel}</div>
                      <div className="text-xs text-slate-400">
                        {new Date(item.createdAt).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900">{item.langLabel}</div>
                      <div className="text-xs text-slate-500">{item.layoutName}</div>
                    </td>
                    <td className="max-w-[200px] truncate px-3 py-3 font-medium text-slate-700">
                      {item.title}
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-lg bg-indigo-50 px-2 py-0.5 font-extrabold text-indigo-700">
                        {item.netWpm} WPM
                      </span>
                    </td>
                    <td className="px-3 py-3 font-bold text-emerald-700">{item.accuracy}%</td>
                    <td className="px-3 py-3 font-mono text-slate-600">
                      {item.kdph.toLocaleString()}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setInspected(item);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="rounded-lg bg-slate-100 px-2.5 py-1 font-bold text-slate-700 transition hover:bg-indigo-600 hover:text-white"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
