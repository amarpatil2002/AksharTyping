import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { getApiErrorMessage } from "../../../shared/api/axios";
import { typingExamApi } from "../services/typingExamApi";
import type {
  CountSet,
  MetricKind,
  TypingResultAnalytics,
  TypingResultSummary,
} from "../types/typingExam.types";
import {
  Panel,
  ReportStyle,
  SmallUnitToggle,
  clock,
  fmt,
  int,
  pickMetric,
} from "../components/resultShared";

const C = {
  green: "#10B981",
  red: "#EF4444",
  amber: "#F59E0B",
  violet: "#8B5CF6",
  indigo: "#4F46E5",
  slate: "#94A3B8",
  grid: "#F1F5F9",
};

type Row = {
  minute: number;
  label: string;
  start: number;
  end: number;
  typed: number;
  correct: number;
  incorrect: number;
  extra: number;
  gross: number | null;
  net: number | null;
  acc: number | null;
  cumTyped: number | null;
  cumCorrect: number | null;
};

const mean = (v: number[]) =>
  v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
const minuteLabel = (s: number) => {
  const m = s / 60;
  return Math.abs(m - Math.round(m)) < 0.05
    ? String(Math.round(m))
    : m.toFixed(1);
};

function Kpi({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  color: string;
}) {
  return (
    <Panel className="p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className={`mt-1 text-2xl font-extrabold ${color}`}>{value}</div>
      <div className="mt-1 text-[11px] text-slate-500">{sub}</div>
    </Panel>
  );
}

function Chip({
  tone,
  children,
}: {
  tone: "green" | "red" | "amber" | "indigo" | "slate" | "sky";
  children: ReactNode;
}) {
  const map = {
    green: "bg-emerald-50 text-emerald-800 border-emerald-200",
    red: "bg-rose-50 text-rose-800 border-rose-200",
    amber: "bg-amber-50 text-amber-800 border-amber-200",
    indigo: "bg-indigo-50 text-indigo-800 border-indigo-200",
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    sky: "bg-sky-50 text-sky-800 border-sky-200",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${map[tone]}`}
    >
      {children}
    </span>
  );
}

function Donut({
  title,
  counts,
  unit,
  active,
}: {
  title: string;
  counts: CountSet | null | undefined;
  unit: string;
  active: boolean;
}) {
  const correct = counts?.correct ?? 0;
  const incorrect = counts?.incorrect ?? 0;
  const extra = counts?.extra ?? 0;
  // Everything in the passage that was neither typed correctly nor typed wrongly is missing,
  // so words/characters never reached (unfinished test) are counted here too.
  const missing = counts
    ? Math.max(counts.missing, counts.expected - correct - incorrect, 0)
    : 0;
  const data = [
    {
      name: "Correct",
      value: correct,
      color: C.green,
      text: "text-emerald-600",
    },
    {
      name: "Incorrect",
      value: incorrect,
      color: C.red,
      text: "text-rose-600",
    },
    { name: "Missing", value: missing, color: C.amber, text: "text-amber-600" },
    { name: "Extra", value: extra, color: C.violet, text: "text-violet-600" },
  ];
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const expected = counts?.expected ?? 0;
  const correctPct = expected > 0 ? (correct / expected) * 100 : null;
  return (
    <div
      className={`flex flex-col items-center rounded-xl p-3 transition ${active ? "bg-indigo-50/10 ring-2 ring-indigo-500/20" : ""}`}
    >
      <div className="relative h-48 w-full">
        {total > 0 ? (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="90%"
                  minAngle={4}
                  paddingAngle={2}
                  stroke="#fff"
                  strokeWidth={2}
                >
                  {data
                    .filter((d) => d.value > 0)
                    .map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [
                    `${value} ${unit}`,
                    String(name),
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <div>
                <strong className="block text-xl font-extrabold text-slate-900">
                  {correctPct != null ? `${Math.round(correctPct)}%` : "—"}
                </strong>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  of passage correct
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="grid h-full place-items-center text-xs text-slate-400">
            No {unit} counts
          </div>
        )}
      </div>
      <div className="mt-3 w-full text-center text-xs font-bold text-slate-900">
        {title} Composition ({int(total)} units)
      </div>
      <div className="mt-2 grid w-full grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
        {data.map((d) => (
          <div key={d.name} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-slate-500">
              <i
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: d.color }}
              />
              {d.name}
            </span>
            <span className={`font-semibold ${d.text}`}>
              {int(d.value)}
              <span className="ml-1 font-normal text-slate-400">
                {total > 0 ? `${((d.value / total) * 100).toFixed(1)}%` : ""}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

type AnalyticsProps = {
  /** Rendered inside the result page: no outer chrome, metric controlled by the parent. */
  embedded?: boolean;
  metric?: MetricKind;
  onMetricChange?: (m: MetricKind) => void;
  /** Embedded only: returns to the result tab. */
  onBack?: () => void;
};

export function TypingResultAnalyticsPage({
  embedded = false,
  metric: forced,
  onMetricChange,
  onBack,
}: AnalyticsProps = {}) {
  const { examId = "", attemptId = "" } = useParams();
  const location = useLocation();
  const nav = (location.state ?? {}) as { metric?: MetricKind };

  const [summary, setSummary] = useState<TypingResultSummary | null>(null);
  const [analytics, setAnalytics] = useState<TypingResultAnalytics | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [choice, setChoice] = useState<MetricKind | null>(nav.metric ?? null);

  useEffect(() => {
    if (!attemptId) {
      setError("Attempt ID is missing.");
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    Promise.allSettled([
      typingExamApi.getResultSummary(attemptId),
      typingExamApi.getResultAnalytics(attemptId),
    ])
      .then(([s, a]) => {
        if (!active) return;
        if (s.status === "fulfilled") setSummary(s.value.result);
        else setError(getApiErrorMessage(s.reason));
        if (a.status === "fulfilled") setAnalytics(a.value.analytics);
        else setError((cur) => cur ?? getApiErrorMessage(a.reason));
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [attemptId]);

  const body = analytics?.analytics;
  const wordCore =
    summary?.coreMetrics.word ?? summary?.coreMetrics.hybrid?.word ?? null;
  const charCore =
    summary?.coreMetrics.character ??
    summary?.coreMetrics.hybrid?.character ??
    null;
  const hasWord = !!wordCore && body?.metricAvailability?.word !== false;
  const hasChar = !!charCore && body?.metricAvailability?.character !== false;
  const examType = String(summary?.examType ?? analytics?.examType ?? "WORD");
  const metric = pickMetric(forced ?? choice, examType, hasWord, hasChar);
  const changeMetric = (m: MetricKind) => {
    setChoice(m);
    onMetricChange?.(m);
  };
  const isChar = metric === "character";
  const unit = isChar ? "CPM" : "WPM";
  const noun = isChar ? "Characters" : "Words";
  const km =
    summary?.coreMetrics.keystrokes ??
    analytics?.coreMetrics.keystrokes ??
    null;
  const activity = body?.activity ?? null;
  const required =
    summary?.examPolicy.speed?.required != null &&
    String(summary.examPolicy.speed.unit).toUpperCase() === unit
      ? summary.examPolicy.speed.required
      : null;

  const rows = useMemo<Row[]>(
    () =>
      (body?.speedTimeline ?? []).map((p, i) => ({
        minute: p.minute ?? i + 1,
        label:
          p.startSeconds != null && p.endSeconds != null
            ? `${minuteLabel(p.startSeconds)}–${minuteLabel(p.endSeconds)}m`
            : `${i}–${i + 1}m`,
        start: p.startSeconds ?? i * 60,
        end: p.endSeconds ?? (i + 1) * 60,
        typed: (isChar ? p.typedCharacters : p.typedWords) ?? 0,
        correct: (isChar ? p.correctCharacters : p.correctWords) ?? 0,
        incorrect: (isChar ? p.incorrectCharacters : p.incorrectWords) ?? 0,
        extra: (isChar ? p.extraCharacters : p.extraWords) ?? 0,
        gross: (isChar ? p.grossCpm : p.grossWpm) ?? null,
        net: (isChar ? p.correctCpm : p.correctWpm) ?? null,
        acc: isChar
          ? (p.characterAccuracy ?? null)
          : (p.wordAccuracy ?? p.accuracy ?? null),
        cumTyped:
          (isChar ? p.cumulativeTypedCharacters : p.cumulativeTypedWords) ??
          null,
        cumCorrect:
          (isChar ? p.cumulativeCorrectCharacters : p.cumulativeCorrectWords) ??
          null,
      })),
    [body, isChar],
  );

  if (loading)
    return (
      <main className="grid min-h-screen place-items-center bg-[#F8FAFC] text-sm font-semibold text-slate-500">
        Loading your performance report…
      </main>
    );

  if (!summary || !analytics)
    return (
      <main className="grid min-h-screen place-items-center bg-[#F8FAFC] px-4 py-12">
        <Panel className="w-full max-w-xl p-7">
          <AlertTriangle className="text-amber-500" size={30} />
          <h1 className="mt-3 text-xl font-extrabold">Analytics unavailable</h1>
          <p className="mt-2 text-sm text-slate-500">
            {error ??
              "The performance report could not be loaded for this attempt."}
          </p>
          <Link
            to={`/typing-exams/${encodeURIComponent(examId)}/results/${encodeURIComponent(attemptId)}`}
            state={location.state}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
          >
            <ArrowLeft size={16} /> Back to result
          </Link>
        </Panel>
      </main>
    );

  const resultPath = `/typing-exams/${encodeURIComponent(examId)}/results/${encodeURIComponent(attemptId)}`;
  const linkState = { ...(location.state as object | null), metric };

  const core = isChar ? charCore : wordCore;
  const netAvg = isChar ? charCore?.correctCpm : wordCore?.correctWpm;
  const grossAvg = isChar ? charCore?.grossCpm : wordCore?.grossWpm;
  const nets = rows.map((r) => r.net).filter((v): v is number => v != null);
  const accs = rows.map((r) => r.acc).filter((v): v is number => v != null);
  const peak = nets.length ? Math.max(...nets) : null;
  const low = nets.length ? Math.min(...nets) : null;
  const rowsWithNet = rows.filter((r) => r.net != null);
  const peakRows = rowsWithNet.filter((r) => r.net === peak);
  const lowRows = rowsWithNet.filter((r) => r.net === low);
  const fastest = peakRows[0];
  const slowest = lowRows[lowRows.length - 1];
  const consistency =
    (isChar
      ? body?.characterConsistencyPercentage
      : body?.wordConsistencyPercentage) ?? null;
  const otherConsistency =
    (isChar
      ? body?.wordConsistencyPercentage
      : body?.characterConsistencyPercentage) ?? null;
  const insights = body?.insights;
  const trend = analytics.insights?.accuracyTrend ?? null;
  const dropRows = rows.filter(
    (r, i) =>
      i > 0 &&
      r.acc != null &&
      rows[i - 1].acc != null &&
      (r.acc as number) < (rows[i - 1].acc as number) - 5,
  );
  const activeTotal =
    (activity?.activeTypingSeconds ?? 0) + (activity?.idleSeconds ?? 0);
  const activePct =
    activity && activeTotal > 0
      ? ((activity.activeTypingSeconds ?? 0) / activeTotal) * 100
      : null;
  const speedTitle = `${unit}`;

  return (
    <Shell embedded={embedded}>
      <div
        className={embedded ? "space-y-6" : "mx-auto max-w-[1440px] space-y-6"}
      >
        {!embedded && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              to={resultPath}
              state={linkState}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-700"
            >
              <ArrowLeft size={14} /> Back to result
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 lg:flex-1">
            <span className="mb-2 inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              Graphical Representation • {summary.exam.name}
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {clock(summary.elapsedSeconds)} Speed, Accuracy & Keystroke
              Telemetry
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Interactive charts across {rows.length} intervals of{" "}
              {body?.intervalSeconds ?? 60}s.
            </p>
          </div>

          {/* diagnostic insights (right side of the heading) */}
          <Panel className="p-4 sm:p-5 lg:w-[52%] lg:shrink-0">
            <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Automated diagnostic insights
            </div>
            <div className="flex flex-wrap gap-2.5">
              {trend && (
                <Chip
                  tone={
                    trend === "IMPROVING"
                      ? "green"
                      : trend === "DECLINING"
                        ? "red"
                        : "slate"
                  }
                >
                  {trend === "DECLINING" ? (
                    <TrendingDown size={14} />
                  ) : (
                    <TrendingUp size={14} />
                  )}
                  Accuracy{" "}
                  {trend === "IMPROVING"
                    ? "Improving"
                    : trend === "DECLINING"
                      ? "Declining"
                      : "Steady"}{" "}
                  ({trend})
                </Chip>
              )}
              {insights?.speedDropDetected && (
                <Chip tone="red">
                  <TrendingDown size={14} /> Speed Drop Detected
                </Chip>
              )}
              {insights?.speedImproved && (
                <Chip tone="green">
                  <TrendingUp size={14} /> Speed Improved
                </Chip>
              )}
              {insights?.accuracyDropDetected && (
                <Chip tone="amber">
                  <AlertTriangle size={14} /> Accuracy Drop Detected
                  {dropRows.length
                    ? ` (${dropRows.map((r) => r.label).join(", ")})`
                    : ""}
                </Chip>
              )}
              {fastest && (
                <Chip tone="indigo">
                  Strongest / Fastest: {fastest.label} ({fmt(fastest.net, 0)}{" "}
                  {unit})
                </Chip>
              )}
              {slowest && (
                <Chip tone="slate">
                  Slowest / Weakest: {slowest.label} ({fmt(slowest.net, 0)}{" "}
                  {unit})
                </Chip>
              )}
              {insights?.mostConsistentMetric &&
                insights.mostConsistentMetric !== "NONE" && (
                  <Chip tone="sky">
                    Most Consistent: {insights.mostConsistentMetric}
                  </Chip>
                )}
            </div>
          </Panel>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Kpi
            label="Peak speed"
            value={`${fmt(peak, peak != null && Number.isInteger(peak) ? 0 : 1)} ${unit}`}
            color="text-emerald-600"
            sub={
              peakRows.length
                ? `Achieved in ${peakRows.map((r) => r.label).join(" & ")}`
                : "—"
            }
          />
          <Kpi
            label="Lowest speed"
            value={`${fmt(low, low != null && Number.isInteger(low) ? 0 : 1)} ${unit}`}
            color="text-rose-600"
            sub={
              lowRows.length
                ? `Recorded in ${lowRows.map((r) => r.label).join(" & ")}`
                : "—"
            }
          />
          <Kpi
            label="Average speed"
            value={`${fmt(netAvg)} ${unit}`}
            color="text-indigo-600"
            sub={`Gross avg: ${fmt(grossAvg)} ${unit}`}
          />
          <Kpi
            label="Avg interval accuracy"
            value={accs.length ? `${fmt(mean(accs), 2)}%` : "—"}
            color="text-slate-900"
            sub={`Overall ${isChar ? "char" : "word"} acc: ${fmt(core?.accuracy, 2)}%`}
          />
          <Kpi
            label="Consistency score"
            value={consistency != null ? `${fmt(consistency)}%` : "—"}
            color="text-sky-600"
            sub={
              otherConsistency != null
                ? `${isChar ? "Word" : "Char"} consistency: ${fmt(otherConsistency, 2)}%`
                : "Interval-to-interval steadiness"
            }
          />
          <Panel className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Std 5-char WPM & KDPH
            </div>
            <div className="mt-1 text-2xl font-extrabold">
              {fmt(km?.alignedStandardWpm, 2)}{" "}
              <span className="text-xs font-bold text-slate-400">WPM</span>
            </div>
            <div className="mt-1 font-mono text-[11px] font-semibold text-indigo-600">
              {int(km?.alignedKdph)} Aligned KDPH
            </div>
          </Panel>
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-indigo-600" />
            <span className="text-xs font-bold text-slate-800 sm:text-sm">
              Graph metric unit:
            </span>
            <span className="text-xs text-slate-500">
              Showing {isChar ? "character-level (CPM)" : "word-level (WPM)"}{" "}
              graphs & volume
            </span>
          </div>
          {hasWord && hasChar ? (
            <SmallUnitToggle
              metric={metric}
              hasWord={hasWord}
              hasChar={hasChar}
              onChange={changeMetric}
            />
          ) : (
            <span className="text-xs text-slate-400">
              Only {isChar ? "character" : "word"} metrics exist for this exam.
            </span>
          )}
        </div>

        {/* charts */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <Panel className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">
                  {rows.length}-Interval Speed & Accuracy Trend ({unit})
                </h2>
                <p className="text-xs text-slate-500">
                  Gross vs. net speed, target threshold & accuracy % (right
                  axis)
                </p>
              </div>
              {required != null && (
                <span className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-[11px] font-bold text-rose-700">
                  Target: {required} {unit}
                </span>
              )}
            </div>
            <div className="h-72 w-full">
              {rows.length > 1 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={rows}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="y"
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      domain={[
                        0,
                        (max: number) => Math.max(max, required ?? 0) + 5,
                      ]}
                    />
                    <YAxis
                      yAxisId="acc"
                      orientation="right"
                      domain={[
                        Math.max(
                          0,
                          Math.floor(
                            Math.min(...(accs.length ? accs : [70])) / 10,
                          ) *
                            10 -
                            10,
                        ),
                        100,
                      ]}
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
                    {required != null && (
                      <ReferenceLine
                        yAxisId="y"
                        y={required}
                        stroke={C.red}
                        strokeDasharray="6 4"
                      />
                    )}
                    <Line
                      yAxisId="y"
                      type="monotone"
                      dataKey="gross"
                      name={`Gross ${speedTitle}`}
                      stroke={C.slate}
                      strokeWidth={2}
                      dot={false}
                    />
                    <Area
                      yAxisId="y"
                      type="monotone"
                      dataKey="net"
                      name={`Net Correct ${speedTitle}`}
                      stroke={C.indigo}
                      strokeWidth={2.5}
                      fill="rgba(79,70,229,0.12)"
                      dot={{ r: 3.5 }}
                    />
                    <Line
                      yAxisId="acc"
                      type="monotone"
                      dataKey="acc"
                      name={`${isChar ? "Character" : "Word"} Accuracy (%)`}
                      stroke={C.green}
                      strokeWidth={2}
                      dot={{ r: 3 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center rounded-lg bg-slate-50 text-xs text-slate-400">
                  A trend appears when at least two intervals are recorded.
                </div>
              )}
            </div>
          </Panel>

          <Panel className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">
                  Minute-by-Minute Correct vs. Error Volume ({noun})
                </h2>
                <p className="text-xs text-slate-500">
                  Stacked breakdown of correct, incorrect and extra volume per
                  interval
                </p>
              </div>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                {rows.length} Intervals
              </span>
            </div>
            <div className="h-72 w-full">
              {rows.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={rows}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip cursor={{ fill: "#F3F6FB" }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" />
                    <Bar
                      dataKey="correct"
                      name={`Correct ${noun}`}
                      stackId="v"
                      fill={C.green}
                      maxBarSize={44}
                    />
                    <Bar
                      dataKey="incorrect"
                      name={`Incorrect ${noun}`}
                      stackId="v"
                      fill={C.red}
                      maxBarSize={44}
                    />
                    <Bar
                      dataKey="extra"
                      name={`Extra ${noun}`}
                      stackId="v"
                      fill={C.violet}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={44}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center rounded-lg bg-slate-50 text-xs text-slate-400">
                  Interval volume was not returned for this attempt.
                </div>
              )}
            </div>
          </Panel>

          <Panel className="flex flex-col justify-between p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">
                  Word & Character Composition Breakdown
                </h2>
                <p className="text-xs text-slate-500">
                  Side-by-side distribution of correct, incorrect, missing &
                  extra units
                </p>
              </div>
              {hasWord && hasChar && (
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                  {(["word", "character"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => changeMetric(k)}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${metric === k ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-900"}`}
                    >
                      {k === "word" ? "Word" : "Char"}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="my-auto grid grid-cols-1 items-center gap-6 sm:grid-cols-2">
              <Donut
                title="Words"
                unit="words"
                counts={summary.summary.words}
                active={!isChar}
              />
              <Donut
                title="Characters"
                unit="characters"
                counts={summary.summary.characters}
                active={isChar}
              />
            </div>
          </Panel>

          <Panel className="space-y-5 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold">
                  Keystroke & Pause Activity Telemetry
                </h2>
                <p className="text-xs text-slate-500">
                  Input stream events, correction behaviour & hesitation pauses
                </p>
              </div>
              {activePct != null && (
                <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-700">
                  {activePct.toFixed(1)}% Active
                </span>
              )}
            </div>
            {activity ? (
              <>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                    <span className="flex items-center gap-1.5 text-emerald-700">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />{" "}
                      Active typing:{" "}
                      <strong>{fmt(activity.activeTypingSeconds, 2)}s</strong>
                    </span>
                    <span className="flex items-center gap-1.5 text-amber-700">
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />{" "}
                      Idle / pauses:{" "}
                      <strong>{fmt(activity.idleSeconds, 2)}s</strong>
                    </span>
                  </div>
                  <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-emerald-500"
                      style={{ width: `${activePct ?? 0}%` }}
                    />
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${100 - (activePct ?? 0)}%` }}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    [
                      "Total input events",
                      int(activity.totalInputEvents),
                      "Verified stream",
                      "border-indigo-100 bg-indigo-50/60 text-indigo-950",
                    ],
                    [
                      "Insertions",
                      int(activity.insertionCount),
                      "Text entry chunks",
                      "border-slate-100 bg-slate-50 text-slate-900",
                    ],
                    [
                      "Deletions / backspace",
                      int(activity.backspaceCount ?? activity.deletionCount),
                      `${fmt(activity.correctionRate, 2)}% correction rate`,
                      "border-rose-100 bg-rose-50/60 text-rose-700",
                    ],
                    [
                      "Delete key / replace",
                      `${int(activity.deleteKeyCount)} / ${int(activity.replacementCount)}`,
                      "Forward del / replace",
                      "border-slate-100 bg-slate-50 text-slate-700",
                    ],
                    [
                      "Pause count",
                      int(activity.pauseCount),
                      `Avg: ${fmt(activity.averagePauseSeconds, 3)}s`,
                      "border-amber-100 bg-amber-50/60 text-amber-900",
                    ],
                    [
                      "Longest pause",
                      `${fmt(activity.longestPauseSeconds, 3)}s`,
                      `Total: ${fmt(activity.totalPauseSeconds, 3)}s`,
                      "border-amber-100 bg-amber-50/60 text-amber-900",
                    ],
                  ].map(([label, value, note, cls]) => (
                    <div key={label} className={`rounded-xl border p-3 ${cls}`}>
                      <div className="text-[10px] font-bold opacity-70">
                        {label}
                      </div>
                      <div className="mt-0.5 text-xl font-extrabold">
                        {value}
                      </div>
                      <div className="text-[11px] opacity-70">{note}</div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="grid h-40 place-items-center rounded-lg bg-slate-50 text-xs text-slate-400">
                Input-event telemetry is not available for this attempt.
              </div>
            )}
          </Panel>
        </div>

        {/* interval log */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-bold">
                Complete Interval Performance Log
              </h2>
              <p className="text-xs text-slate-500">
                Granular {body?.intervalSeconds ?? 60}-second window metrics
                with cumulative {noun.toLowerCase()} progression
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {fastest && (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">
                  Strongest: {fastest.label} ({fmt(fastest.net, 0)} {unit})
                </span>
              )}
              {slowest && (
                <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                  Weakest: {slowest.label} ({fmt(slowest.net, 0)} {unit})
                </span>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wider text-slate-500">
                  {[
                    "Interval",
                    "Window (s)",
                    `Typed ${noun}`,
                    "Correct / Inc / Ext",
                    `Gross ${unit}`,
                    `Net ${unit}`,
                    "Accuracy %",
                    `Cum. ${noun} (Typ/Cor)`,
                  ].map((h) => (
                    <th key={h} className="px-3.5 py-3 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const strong =
                    fastest?.minute === r.minute && rows.length > 1;
                  const weak = slowest?.minute === r.minute && rows.length > 1;
                  return (
                    <tr
                      key={r.minute}
                      className={
                        strong
                          ? "bg-emerald-50/40"
                          : weak
                            ? "bg-rose-50/40"
                            : "hover:bg-slate-50"
                      }
                    >
                      <td className="whitespace-nowrap px-3.5 py-3 font-bold">
                        {r.label}
                        {strong && (
                          <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800">
                            STRONGEST
                          </span>
                        )}
                        {weak && (
                          <span className="ml-1.5 rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-800">
                            WEAKEST
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3 font-mono text-slate-500">
                        {r.start}–{r.end}s
                      </td>
                      <td className="px-3.5 py-3 font-semibold text-slate-800">
                        {r.typed}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 font-mono">
                        <span className="font-bold text-emerald-700">
                          {r.correct}
                        </span>{" "}
                        /{" "}
                        <span className="font-bold text-rose-600">
                          {r.incorrect}
                        </span>{" "}
                        /{" "}
                        <span className="font-bold text-violet-600">
                          {r.extra}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-slate-600">
                        {fmt(r.gross, 0)}
                      </td>
                      <td className="px-3.5 py-3 font-extrabold text-indigo-700">
                        {fmt(r.net, 0)}
                      </td>
                      <td
                        className={`px-3.5 py-3 font-semibold ${(r.acc ?? 100) < 90 ? "text-amber-700" : "text-emerald-700"}`}
                      >
                        {r.acc != null ? `${fmt(r.acc, 2)}%` : "—"}
                      </td>
                      <td className="px-3.5 py-3 font-mono text-slate-700">
                        {int(r.cumTyped)} /{" "}
                        <span className="font-bold text-slate-900">
                          {int(r.cumCorrect)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {!rows.length && (
                  <tr>
                    <td
                      colSpan={8}
                      className="p-8 text-center text-sm text-slate-500"
                    >
                      Interval data was not returned for this attempt.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {embedded && onBack && (
          <div className="flex justify-center pt-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <ArrowLeft size={16} /> Back to result
            </button>
          </div>
        )}

        {error && (
          <p className="text-xs text-amber-700">
            Some report data could not be loaded: {error}
          </p>
        )}
      </div>
    </Shell>
  );
}

function Shell({
  embedded,
  children,
}: {
  embedded: boolean;
  children: ReactNode;
}) {
  if (embedded) return <>{children}</>;
  return (
    <main className="typing-report min-h-screen bg-[#F8FAFC] px-4 py-6 text-slate-900 antialiased sm:px-6 lg:px-8">
      <ReportStyle />
      {children}
    </main>
  );
}
