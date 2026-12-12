import { useEffect, type ReactNode } from "react";

import type { MetricKind } from "../types/typingExam.types";

export const fmt = (v: number | null | undefined, d = 1): string =>
  v == null || !Number.isFinite(v) ? "—" : v.toFixed(d);

export const int = (v: number | null | undefined): string =>
  v == null || !Number.isFinite(v) ? "—" : Math.round(v).toLocaleString();

export function clock(seconds: number | null | undefined): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  return `${Math.floor(safe / 60)}m ${String(safe % 60).padStart(2, "0")}s`;
}

/**
 * WORD exam      -> opens in word, toggle lets you view character too.
 * CHARACTER exam -> opens in character, toggle lets you view word if present.
 * A manual choice always wins when that metric exists.
 */
export function pickMetric(
  choice: MetricKind | null | undefined,
  examType: string | undefined,
  hasWord: boolean,
  hasChar: boolean,
): MetricKind {
  if (choice === "character" && hasChar) return "character";
  if (choice === "word" && hasWord) return "word";
  if (String(examType ?? "").toUpperCase() === "CHARACTER" && hasChar)
    return "character";
  return hasWord ? "word" : "character";
}

export function UnitToggle({
  metric,
  hasWord,
  hasChar,
  onChange,
}: {
  metric: MetricKind;
  hasWord: boolean;
  hasChar: boolean;
  onChange: (m: MetricKind) => void;
}) {
  if (!(hasWord && hasChar)) return null;
  return (
    <div
      role="tablist"
      aria-label="Result unit"
      className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1"
    >
      {(["word", "character"] as const).map((kind) => (
        <button
          key={kind}
          type="button"
          role="tab"
          aria-selected={metric === kind}
          onClick={() => onChange(kind)}
          className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition ${
            metric === kind
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {kind === "word" ? "WORD · WPM" : "CHARACTER · CPM"}
        </button>
      ))}
    </div>
  );
}

export function SmallUnitToggle({
  metric,
  hasWord,
  hasChar,
  onChange,
}: {
  metric: MetricKind;
  hasWord: boolean;
  hasChar: boolean;
  onChange: (m: MetricKind) => void;
}) {
  if (!(hasWord && hasChar)) return null;
  return (
    <div
      role="tablist"
      aria-label="Word or character"
      className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5"
    >
      {(["word", "character"] as const).map((k) => (
        <button
          key={k}
          type="button"
          role="tab"
          aria-selected={metric === k}
          onClick={() => onChange(k)}
          className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold transition ${
            metric === k
              ? "bg-white text-indigo-700 shadow-sm"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          {k === "word" ? "Word" : "Char"}
        </button>
      ))}
    </div>
  );
}

export type ReportPage = "result" | "analytics";

/** Loads Inter + JetBrains Mono and scopes them to `.typing-report`, like the HTML design. */
export function ReportStyle() {
  useEffect(() => {
    const id = "typing-report-fonts";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&display=swap";
    document.head.appendChild(link);
  }, []);
  return (
    <style>{`.typing-report{font-family:'Inter',system-ui,sans-serif}.typing-report .font-mono{font-family:'JetBrains Mono',ui-monospace,monospace}`}</style>
  );
}

export function PageTabs({
  active,
  onSelect,
}: {
  active: ReportPage;
  onSelect: (page: ReportPage) => void;
}) {
  const base =
    "flex items-center gap-2 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm";
  const item = (page: ReportPage, n: number, label: string) => {
    const current = active === page;
    return (
      <button
        type="button"
        onClick={() => onSelect(page)}
        className={`${base} ${current ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
      >
        <span
          className={`flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold ${
            current ? "bg-indigo-600 text-white" : "bg-slate-200 text-slate-700"
          }`}
        >
          {n}
        </span>
        {label}
      </button>
    );
  };
  return (
    <nav
      aria-label="Report pages"
      className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/90 p-1"
    >
      {item("result", 1, "Result & Passage Compare")}
      {item("analytics", 2, "Graphical Representation")}
    </nav>
  );
}

export function Row({
  label,
  children,
  last,
}: {
  label: string;
  children: ReactNode;
  last?: boolean;
}) {
  return (
    <div
      className={`flex justify-between py-1 ${last ? "" : "border-b border-slate-50"}`}
    >
      <span className="text-slate-500">{label}</span>
      <span className="font-mono font-bold text-slate-900">{children}</span>
    </div>
  );
}

export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHead({
  badge,
  badgeClass,
  title,
  sub,
  chip,
}: {
  badge: string;
  badgeClass: string;
  title: string;
  sub: string;
  chip?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
      <div className="flex items-center gap-2">
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${badgeClass}`}
        >
          {badge}
        </span>
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          <p className="text-[10px] text-slate-400">{sub}</p>
        </div>
      </div>
      {chip}
    </div>
  );
}
