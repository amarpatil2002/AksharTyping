// DashboardWidgets.tsx
import type { ReactNode } from "react";
import type {
  ActiveAttempt,
  DashboardCharts,
  DashboardKpis,
  ExamComparisonRow,
  MistakeCategory,
} from "../types/typingResults.types";

const formatNumber = (value: number | null, digits = 1): string =>
  value === null ? "—" : value.toFixed(digits);

/* ------------------------------ KPI cards --------------------------------- */

function KpiCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 tabular-nums">
      <span className="block text-xs font-bold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <strong className="mt-1 block text-2xl font-extrabold text-slate-900">
        {value}
      </strong>
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </div>
  );
}

export function KpiGrid({ kpis }: { kpis: DashboardKpis }) {
  const {
    averageNetSpeed,
    typedWordAccuracy,
    qualificationRate,
    keystrokeSpeed,
  } = kpis;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      <KpiCard
        label="Total Attempts"
        value={String(kpis.totalAttempts)}
        hint={
          kpis.unverifiedCount > 0
            ? `${kpis.unverifiedCount} unverified`
            : "All verified"
        }
      />
      <KpiCard
        label="Avg Net Speed"
        value={`${formatNumber(averageNetSpeed.value)} ${averageNetSpeed.unit}`}
        hint={`Latest ${formatNumber(averageNetSpeed.latest)} • Target ${formatNumber(averageNetSpeed.target, 0)}`}
      />
      <KpiCard
        label="Typing Accuracy"
        value={`${formatNumber(typedWordAccuracy.value)}%`}
        hint={`Latest ${formatNumber(typedWordAccuracy.latest)}%`}
      />
      <KpiCard
        label="Qualification Rate"
        value={`${qualificationRate.percentage}%`}
        hint={`${qualificationRate.qualified}/${qualificationRate.total} qualified`}
      />
      <KpiCard
        label="Keystroke Speed"
        value={`${formatNumber(keystrokeSpeed.value, 0)} ${keystrokeSpeed.unit}`}
        hint={`Latest ${formatNumber(keystrokeSpeed.latestGross, 0)}`}
      />
    </div>
  );
}

/* --------------------------- Active attempt banner ------------------------ */

export function ActiveAttemptBanner({
  attempt,
  onResume,
}: {
  attempt: ActiveAttempt;
  onResume: (attempt: ActiveAttempt) => void;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-extrabold text-indigo-900">
          Exam in progress
        </p>
        <p className="mt-0.5 truncate font-mono text-xs text-indigo-700">
          {attempt.examId} • {attempt.typedChars} characters typed
        </p>
        <p className="mt-1 truncate text-xs text-slate-600">
          {attempt.passagePreview}
        </p>
      </div>
      <button
        type="button"
        onClick={() => onResume(attempt)}
        className="shrink-0 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-indigo-700"
      >
        Resume Exam
      </button>
    </div>
  );
}

/* ----------------------- Qualification breakdown -------------------------- */

const BREAKDOWN_ROWS: Array<{
  key: keyof DashboardCharts["qualificationBreakdown"];
  label: string;
  color: string;
}> = [
  { key: "qualified", label: "Qualified", color: "bg-emerald-500" },
  {
    key: "failedSpeedOnly",
    label: "Failed — speed only",
    color: "bg-amber-500",
  },
  {
    key: "failedMarksOnly",
    label: "Failed — marks only",
    color: "bg-orange-500",
  },
  {
    key: "failedSpeedAndMarks",
    label: "Failed — speed & marks",
    color: "bg-rose-500",
  },
  { key: "other", label: "Other", color: "bg-slate-400" },
];

export function QualificationBreakdown({
  data,
}: {
  data: DashboardCharts["qualificationBreakdown"];
}) {
  const total = Object.values(data).reduce((sum, value) => sum + value, 0);

  return (
    <SectionCard title="Qualification Breakdown">
      <ul className="space-y-3">
        {BREAKDOWN_ROWS.map(({ key, label, color }) => {
          const count = data[key];
          const width = total > 0 ? (count / total) * 100 : 0;
          return (
            <li key={key} className="space-y-1 text-xs">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>{label}</span>
                <span className="tabular-nums">{count}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${color}`}
                  style={{ width: `${width}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}

/* ----------------------------- Exam comparison ---------------------------- */

export function ExamComparisonTable({ rows }: { rows: ExamComparisonRow[] }) {
  return (
    <SectionCard title="Exam Performance">
      {rows.length === 0 ? (
        <p className="text-xs text-slate-400">No attempts yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-slate-100 text-xs uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3">Exam</th>
                <th className="py-2 pr-3">Attempts</th>
                <th className="py-2 pr-3">Qualified</th>
                <th className="py-2 pr-3">Avg</th>
                <th className="py-2 pr-3">Best</th>
                <th className="py-2">Required</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={`${row.examCode}-${row.layout}`}
                  className="border-b border-slate-50 last:border-0"
                >
                  <td className="py-2.5 pr-3 font-bold text-slate-900">
                    {row.exam ?? row.examCode}
                    <span className="block font-mono text-xs font-normal text-slate-400">
                      {row.language.toUpperCase()} • {row.layout ?? "—"}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">{row.attempts}</td>
                  <td className="py-2.5 pr-3">{row.qualified}</td>
                  <td className="py-2.5 pr-3">{formatNumber(row.avgNetWpm)}</td>
                  <td className="py-2.5 pr-3 font-bold text-emerald-700">
                    {formatNumber(row.bestNetWpm)}
                  </td>
                  <td className="py-2.5">{formatNumber(row.requiredWpm, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

/* ------------------------------ Top mistakes ------------------------------ */

export function TopMistakes({
  mistakes,
  limit = 5,
}: {
  mistakes: Partial<Record<MistakeCategory, number>>;
  limit?: number;
}) {
  const entries = (Object.entries(mistakes) as Array<[MistakeCategory, number]>)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
  const max = entries[0]?.[1] ?? 0;

  return (
    <SectionCard title="Top Mistake Types">
      {entries.length === 0 ? (
        <p className="text-xs text-slate-400">No mistakes recorded.</p>
      ) : (
        <ul className="space-y-3">
          {entries.map(([type, count]) => (
            <li key={type} className="space-y-1 text-xs">
              <div className="flex justify-between font-semibold text-slate-700">
                <span className="capitalize">
                  {type.replace(/_/g, " ").toLowerCase()}
                </span>
                <span className="tabular-nums">{count}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-500"
                  style={{ width: `${max > 0 ? (count / max) * 100 : 0}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

/* ------------------------------ Shared shell ------------------------------ */

export function SectionCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="text-base font-extrabold text-slate-900">{title}</h2>
      {children}
    </div>
  );
}
