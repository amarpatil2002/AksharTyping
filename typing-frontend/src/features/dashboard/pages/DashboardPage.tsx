import { useMemo, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import type { ChartConfiguration } from "chart.js";
import { ROUTES } from "../../../app/config/routes";
import { typingResultsApi } from "../services/typingResultApi";
import type {
  Dashboard,
  SpeedProgressionPoint,
} from "../types/typingResults.types";
import {
  CARD,
  ChartCanvas,
  PATHS,
  PageShell,
  Status,
  int,
  num,
  pct,
  shortDay,
  useAsync,
} from "./shared";

import { useProfile } from "../../profile/context/useProfile";
import { useAuth } from "../../auth/context/useAuth";

const LAST_N = 10;

const PALETTE = [
  "#4F46E5",
  "#F43F5E",
  "#F59E0B",
  "#0EA5E9",
  "#8B5CF6",
  "#14B8A6",
  "#10B981",
  "#64748B",
  "#EC4899",
  "#84CC16",
  "#06B6D4",
  "#A855F7",
];
const legend = {
  position: "bottom" as const,
  labels: { boxWidth: 10, font: { size: 11 } },
};
const base = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend },
};
const grid = { color: "#F1F5F9" };

const byDate = <T extends { date: string }>(rows: T[], n: number) =>
  [...rows].sort((a, b) => a.date.localeCompare(b.date)).slice(-n);

function buildCharts({
  charts,
}: Dashboard): Record<string, ChartConfiguration> {
  // Last 10 exams, oldest -> latest. Chart label = exam number (#1 ... #10)
  const speed = byDate(charts.speedProgression, LAST_N);
  const accuracy = byDate(charts.accuracyComparison, LAST_N);
  const examById = new Map(speed.map((p) => [p.resultId, p]));
  const examLabel = (i: number) => `#${i + 1}`;

  const mistakes = Object.entries(charts.mistakeTypes).filter(
    ([, n]) => (n ?? 0) > 0,
  );
  const q = charts.qualificationBreakdown;
  const slices = [
    ["Qualified (Passed)", q.qualified, "#10B981"],
    ["Failed: Speed Not Met", q.failedSpeedOnly, "#F59E0B"],
    ["Failed: Speed & Marks", q.failedSpeedAndMarks, "#F43F5E"],
    ["Failed: Marks Not Met", q.failedMarksOnly, "#8B5CF6"],
    ["Other", q.other, "#94A3B8"],
  ].filter(([, n]) => Number(n) > 0);

  const xAxisTitle = {
    display: true,
    text: "Last 10 exams (oldest → latest)",
    font: { size: 10 },
    color: "#94A3B8",
  };

  return {
    speed: {
      type: "line",
      data: {
        labels: speed.map((_, i) => examLabel(i)),
        datasets: [
          {
            label: "Net WPM",
            data: speed.map((p) => p.netWpm),
            borderColor: "#4F46E5",
            backgroundColor: "rgba(79,70,229,0.1)",
            borderWidth: 2.5,
            tension: 0.3,
            fill: true,
            pointRadius: 4,
            pointBackgroundColor: "#4F46E5",
          },
          {
            label: "Gross WPM",
            data: speed.map((p) => p.grossWpm),
            borderColor: "#94A3B8",
            borderDash: [4, 4],
            borderWidth: 2,
            tension: 0.3,
            pointRadius: 3,
          },
          {
            label: "Required Benchmark (WPM)",
            data: speed.map((p) => p.required),
            borderColor: "#10B981",
            borderWidth: 1.5,
            pointRadius: 0,
            stepped: true,
          },
        ],
      },
      options: {
        ...base,
        interaction: { mode: "index", intersect: false },
        plugins: {
          ...base.plugins,
          tooltip: {
            callbacks: {
              title: (items) => {
                const p = speed[items[0].dataIndex];
                return `#${items[0].dataIndex + 1} ${p.exam ?? "Exam"}`;
              },
              afterTitle: (items) => {
                const p = speed[items[0].dataIndex];
                return `${shortDay(p.date)}${p.layout ? ` • ${p.layout}` : ""}`;
              },
            },
          },
        },
        scales: {
          y: { beginAtZero: true, grid },
          x: {
            grid: { display: false },
            ticks: { font: { size: 10 } },
            title: xAxisTitle,
          },
        },
      },
    },
    qualification: {
      type: "doughnut",
      data: {
        labels: slices.map((s) => String(s[0])),
        datasets: [
          {
            data: slices.map((s) => Number(s[1])),
            backgroundColor: slices.map((s) => String(s[2])),
            borderWidth: 2,
            borderColor: "#FFFFFF",
            hoverOffset: 4,
          },
        ],
      },
      options: { ...base, cutout: "64%" } as ChartConfiguration["options"],
    },
    mistakes: {
      type: "pie",
      data: {
        labels: mistakes.map(([k]) => k),
        datasets: [
          {
            data: mistakes.map(([, n]) => n ?? 0),
            backgroundColor: PALETTE,
            borderWidth: 2,
            borderColor: "#FFFFFF",
          },
        ],
      },
      options: base,
    },
    accuracy: {
      type: "bar",
      data: {
        labels: accuracy.map((_, i) => examLabel(i)),
        datasets: [
          {
            label: "Typed Word Accuracy %",
            data: accuracy.map((p) => p.mistakeAccuracy ?? p.wordAccuracy),
            backgroundColor: "#10B981",
            borderRadius: 6,
          },
          {
            label: "Keystroke Alignment %",
            data: accuracy.map((p) => p.keystrokeAccuracy),
            backgroundColor: "#6366F1",
            borderRadius: 6,
          },
        ],
      },
      options: {
        ...base,
        plugins: {
          ...base.plugins,
          tooltip: {
            callbacks: {
              title: (items) => {
                const p = accuracy[items[0].dataIndex];
                const exam = examById.get(p.resultId);
                return `#${items[0].dataIndex + 1} ${exam?.exam ?? "Exam"}`;
              },
              afterTitle: (items) =>
                shortDay(accuracy[items[0].dataIndex].date),
            },
          },
        },
        scales: {
          y: { beginAtZero: true, max: 100, grid },
          x: { grid: { display: false }, title: xAxisTitle },
        },
      },
    },
  };
}

function Kpi({
  title,
  tone,
  icon,
  value,
  unit,
  unitClass = "text-slate-500",
  children,
}: {
  title: string;
  tone: string;
  icon: string;
  value: string;
  unit: string;
  unitClass?: string;
  children: ReactNode;
}) {
  return (
    <div className={`${CARD} p-5`}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </span>
        <span
          className={`w-8 h-8 rounded-lg flex items-center justify-center ${tone}`}
        >
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
          </svg>
        </span>
      </div>
      <div className="mt-3 flex items-baseline gap-2 tabular-nums">
        <span className="text-2xl font-bold text-slate-900">{value}</span>
        <span className={`text-xs font-semibold ${unitClass}`}>{unit}</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
        {children}
      </div>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  badge,
  badgeClass,
  config,
}: {
  title: string;
  subtitle: string;
  badge: string;
  badgeClass: string;
  config: ChartConfiguration;
}) {
  const empty = !config.data.datasets.some((d) =>
    d.data.some((v) => v != null),
  );
  return (
    <div className={`${CARD} p-5 flex flex-col min-w-0`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <span
          className={`text-xs font-mono px-2 py-0.5 rounded font-semibold ${badgeClass}`}
        >
          {badge}
        </span>
      </div>
      {empty ? (
        <div className="h-60 flex items-center justify-center text-xs text-slate-400">
          No data yet
        </div>
      ) : (
        <ChartCanvas config={config} />
      )}
    </div>
  );
}

function TableCard({
  title,
  subtitle,
  badge,
  badgeClass,
  children,
}: {
  title: string;
  subtitle: string;
  badge: string;
  badgeClass: string;
  children: ReactNode;
}) {
  return (
    <div className={`${CARD} p-5 flex flex-col min-w-0`}>
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <span
          className={`text-xs font-mono px-2 py-0.5 rounded font-semibold ${badgeClass}`}
        >
          {badge}
        </span>
      </div>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

const TH =
  "py-2 pr-3 text-xs font-bold uppercase tracking-wider text-slate-400";

function LastExamsTable({
  points,
  onOpen,
}: {
  points: SpeedProgressionPoint[];
  onOpen: (resultId: string) => void;
}) {
  if (points.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate-400">No exams yet</p>
    );
  }

  // Same numbering as the graph (#1 oldest ... #N latest); latest shown first
  const rows = points.map((p, i) => ({ p, no: i + 1 })).reverse();

  return (
    <table className="w-full text-left text-xs tabular-nums">
      <thead>
        <tr className="border-b border-slate-100">
          <th className={TH}>#</th>
          <th className={TH}>Exam</th>
          <th className={TH}>Date</th>
          <th className={TH}>Net</th>
          <th className={TH}>Gross</th>
          <th className={TH}>Req.</th>
          <th className={`${TH} pr-0`}>Result</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ p, no }) => {
          const passed =
            p.netWpm != null && p.required != null
              ? p.netWpm >= p.required
              : null;
          return (
            <tr
              key={p.resultId}
              onClick={() => onOpen(p.resultId)}
              className="cursor-pointer border-b border-slate-50 last:border-0 hover:bg-slate-50"
            >
              <td className="py-2.5 pr-3 font-mono text-slate-400">#{no}</td>
              <td className="py-2.5 pr-3 font-semibold text-slate-900">
                <span
                  className="block max-w-[14rem] truncate"
                  title={p.exam ?? undefined}
                >
                  {p.exam ?? "—"}
                </span>
                <span className="block font-mono text-xs font-normal text-slate-400">
                  {p.language.toUpperCase()} • {p.layout ?? "—"}
                </span>
              </td>
              <td className="py-2.5 pr-3 text-slate-600">{shortDay(p.date)}</td>
              <td className="py-2.5 pr-3 font-bold text-indigo-700">
                {num(p.netWpm)}
              </td>
              <td className="py-2.5 pr-3 text-slate-600">{num(p.grossWpm)}</td>
              <td className="py-2.5 pr-3 text-slate-600">{int(p.required)}</td>
              <td className="py-2.5">
                {passed === null ? (
                  <span className="text-slate-300">—</span>
                ) : passed ? (
                  <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                    Passed
                  </span>
                ) : (
                  <span className="rounded bg-rose-50 px-1.5 py-0.5 font-semibold text-rose-700">
                    Below
                  </span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ExamPerformanceTable({ data }: { data: Dashboard["charts"] }) {
  const rows = data.examComparison;

  if (rows.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate-400">No attempts yet</p>
    );
  }

  return (
    <table className="w-full text-left text-xs tabular-nums">
      <thead>
        <tr className="border-b border-slate-100">
          <th className={TH}>Exam</th>
          <th className={TH}>Attempts</th>
          <th className={TH}>Qualified</th>
          <th className={TH}>Avg</th>
          <th className={TH}>Best</th>
          <th className={`${TH} pr-0`}>Required</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={`${row.examCode}-${row.layout}-${row.language}`}
            className="border-b border-slate-50 last:border-0"
          >
            <td className="py-2.5 pr-3 font-semibold text-slate-900">
              <span
                className="block max-w-[14rem] truncate"
                title={row.exam ?? row.examCode}
              >
                {row.exam ?? row.examCode}
              </span>
              <span className="block font-mono text-xs font-normal text-slate-400">
                {row.language.toUpperCase()} • {row.layout ?? "—"}
              </span>
            </td>
            <td className="py-2.5 pr-3">{row.attempts}</td>
            <td className="py-2.5 pr-3">{row.qualified}</td>
            <td className="py-2.5 pr-3">{num(row.avgNetWpm)}</td>
            <td className="py-2.5 pr-3 font-bold text-emerald-700">
              {num(row.bestNetWpm)}
            </td>
            <td className="py-2.5">{int(row.requiredWpm)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { data, loading, error, retry } = useAsync(
    () => typingResultsApi.getDashboard(),
    "dashboard",
  );
  const charts = useMemo(() => (data ? buildCharts(data) : null), [data]);
  const lastExams = useMemo(
    () => (data ? byDate(data.charts.speedProgression, LAST_N) : []),
    [data],
  );
  const secondary =
    "px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs sm:text-sm font-semibold transition cursor-pointer";

  const { user } = useAuth();
  const { data: profile } = useProfile(); // renamed, since `data` is taken

  const fullName = profile?.user.name ?? user?.name ?? "";
  const firstName = fullName.trim().split(/\s+/)[0];

  const speed = data?.kpis.averageNetSpeed;
  let speedMessage = "";

  if (speed?.latest != null && speed.target != null) {
    const gap = Math.round((speed.target - speed.latest) * 10) / 10;

    speedMessage =
      gap > 0
        ? `You are ${gap} ${speed.unit} short of your ${speed.target} ${speed.unit} target.`
        : `You have met your ${speed.target} ${speed.unit} target.`;
  }

  return (
    <PageShell>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome, {firstName}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {speedMessage} Insights from your last 10 exams.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={() => navigate(PATHS.history)} className={secondary}>
            View Attempt History
          </button>
          <button
            onClick={() => navigate(PATHS.newTest)}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            + Start New Test
          </button>
        </div>
      </div>

      {!data || !charts ? (
        <Status loading={loading} error={error} retry={retry} />
      ) : (
        <>
          {/* ---------------- KPI cards (same as before) ---------------- */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi
              title="Average Net Speed"
              tone="bg-indigo-50 text-indigo-600"
              icon="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z"
              value={num(data.kpis.averageNetSpeed.value)}
              unit={data.kpis.averageNetSpeed.unit}
            >
              <span>
                Latest:{" "}
                <strong
                  className={
                    data.kpis.averageNetSpeed.target != null &&
                    (data.kpis.averageNetSpeed.latest ?? 0) <
                      data.kpis.averageNetSpeed.target
                      ? "text-rose-600"
                      : "text-slate-700"
                  }
                >
                  {num(data.kpis.averageNetSpeed.latest)}{" "}
                  {data.kpis.averageNetSpeed.unit}
                </strong>
              </span>
              {data.kpis.averageNetSpeed.target != null && (
                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                  Target: {data.kpis.averageNetSpeed.target}{" "}
                  {data.kpis.averageNetSpeed.unit}
                </span>
              )}
            </Kpi>
            <Kpi
              title="Typed-Word Accuracy"
              tone="bg-emerald-50 text-emerald-600"
              icon="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              value={pct(data.kpis.typedWordAccuracy.value)}
              unit="Typed Basis"
              unitClass="text-emerald-600"
            >
              <span>
                Latest:{" "}
                <strong className="text-slate-700">
                  {pct(data.kpis.typedWordAccuracy.latest)}
                </strong>
              </span>
              <span className="text-slate-400">
                {data.kpis.typedWordAccuracy.attempts} attempts
              </span>
            </Kpi>
            <Kpi
              title="Qualification Rate"
              tone="bg-sky-50 text-sky-600"
              icon="M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-4.5m-9 4.5v-4.5M7.5 3h9v6a4.5 4.5 0 01-9 0V3z"
              value={pct(data.kpis.qualificationRate.percentage, 1)}
              unit={`${data.kpis.qualificationRate.qualified} / ${data.kpis.qualificationRate.total} Qualified`}
              unitClass="text-indigo-600"
            >
              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                {data.kpis.qualificationRate.qualified} Passed
              </span>
              <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold">
                {data.kpis.qualificationRate.notQualified} Not Qualified
              </span>
            </Kpi>
            <Kpi
              title="Keystroke Speed"
              tone="bg-violet-50 text-violet-600"
              icon="M6.75 7.5l3 2.25-3 2.25m4.5 0h3m-9 8.25h13.5A2.25 2.25 0 0021 18V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v12a2.25 2.25 0 002.25 2.25z"
              value={int(data.kpis.keystrokeSpeed.value)}
              unit={data.kpis.keystrokeSpeed.unit}
            >
              <span>
                Latest Gross:{" "}
                <strong className="text-slate-700">
                  {int(data.kpis.keystrokeSpeed.latestGross)} KDPH
                </strong>
              </span>
              <span className="text-slate-400">
                {data.kpis.keystrokeSpeed.keysPerWord} keys/word
              </span>
            </Kpi>
          </section>

          {/* ---------------- Row 1: two graphs ---------------- */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard
              title="1. Speed Progression (Last 10 Exams)"
              subtitle="Net vs. Gross WPM and required benchmark, exam by exam"
              badge="WPM"
              badgeClass="bg-indigo-50 text-indigo-700"
              config={charts.speed}
            />
            <ChartCard
              title="2. Qualification Breakdown"
              subtitle={`Outcome distribution across ${data.kpis.qualificationRate.total} attempts`}
              badge="Donut"
              badgeClass="bg-slate-100 text-slate-600"
              config={charts.qualification}
            />
          </section>

          {/* ---------------- Row 2: two more graphs ---------------- */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <ChartCard
              title="3. Mistake Type Distribution"
              subtitle="Mistakes by category"
              badge="Pie"
              badgeClass="bg-rose-50 text-rose-700"
              config={charts.mistakes}
            />
            <ChartCard
              title="4. Word vs. Keystroke Accuracy % (Last 10 Exams)"
              subtitle="Typed word accuracy vs. keystroke alignment, exam by exam"
              badge="%"
              badgeClass="bg-emerald-50 text-emerald-700"
              config={charts.accuracy}
            />
          </section>

          {/* ---------------- Row 3: half / half tables ---------------- */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <TableCard
              title="Last 10 Exams"
              subtitle="Latest first. Click a row to open its report"
              badge="Latest 10"
              badgeClass="bg-indigo-50 text-indigo-700"
            >
              <LastExamsTable
                points={lastExams}
                onOpen={(id) => navigate(ROUTES.resultById(id))}
              />
            </TableCard>

            <TableCard
              title="Exam Performance"
              subtitle="Attempts, qualification and speed by exam"
              badge="All exams"
              badgeClass="bg-sky-50 text-sky-700"
            >
              <ExamPerformanceTable data={data.charts} />
            </TableCard>
          </section>
        </>
      )}
    </PageShell>
  );
}
