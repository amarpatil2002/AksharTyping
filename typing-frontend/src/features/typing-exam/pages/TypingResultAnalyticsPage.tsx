import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  FileText,
  Gauge,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { getApiErrorMessage } from "../../../shared/api/axios";
import { typingExamApi } from "../services/typingExamApi";
import type {
  MetricKind,
  TypingResultAnalytics,
  TypingResultSummary,
} from "../types/typingExam.types";
import {
  Panel,
  ReportStyle,
  SmallUnitToggle,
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
  at: string;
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

type Slice = { name: string; value: number; color: string };
type ErrorItem = {
  label: string;
  value: number | null;
  color: string;
  help: string;
};

const minuteLabel = (s: number) => {
  const m = s / 60;
  return Math.abs(m - Math.round(m)) < 0.05
    ? String(Math.round(m))
    : m.toFixed(1);
};

const speedText = (v: number | null | undefined) =>
  fmt(v, v != null && Number.isInteger(v) ? 0 : 1);

function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-base font-bold text-slate-900">{children}</h2>;
}

function Ring({
  slices,
  active,
  onActive,
  center,
  caption,
  className,
}: {
  slices: Slice[];
  active: number | null;
  onActive: (i: number | null) => void;
  center: string;
  caption: string;
  className: string;
}) {
  const length = 2 * Math.PI * 50;
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  // Small slices get a minimum size so they can still be seen and hovered.
  const sizes = slices.map((s) =>
    s.value > 0 ? Math.max(s.value / total, 0.025) : 0,
  );
  const sizeTotal = sizes.reduce((a, b) => a + b, 0) || 1;
  const picked = active != null ? slices[active] : null;
  let offset = 0;
  return (
    <div className={`relative aspect-square shrink-0 ${className}`}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle
          cx="60"
          cy="60"
          r="50"
          fill="none"
          stroke={C.grid}
          strokeWidth="12"
        />
        {slices.map((s, i) => {
          const dash = (sizes[i] / sizeTotal) * length;
          const start = offset;
          offset += dash;
          if (!dash) return null;
          return (
            <circle
              key={s.name}
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke={s.color}
              strokeWidth={active === i ? 17 : 12}
              strokeDasharray={`${Math.max(dash - 1, 0.5)} ${length}`}
              strokeDashoffset={-start}
              opacity={active == null || active === i ? 1 : 0.3}
              className="cursor-pointer transition-all duration-200"
              onMouseEnter={() => onActive(i)}
              onMouseLeave={() => onActive(null)}
              onClick={() => onActive(i)}
            />
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center">
        <div>
          <strong className="block text-3xl font-extrabold text-slate-900">
            {picked ? int(picked.value) : center}
          </strong>
          <span className="text-[11px] font-semibold text-slate-500">
            {picked ? picked.name : caption}
          </span>
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon,
  tone,
  value,
  label,
}: {
  icon: ReactNode;
  tone: string;
  value: string;
  label: string;
}) {
  return (
    <div
      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 transition hover:shadow-md ${tone}`}
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white shadow-sm lg:hidden xl:grid">
        {icon}
      </span>
      <div>
        <div className="whitespace-nowrap text-base font-extrabold text-slate-900">
          {value}
        </div>
        <div className="text-xs font-semibold text-slate-500">{label}</div>
      </div>
    </div>
  );
}

function AccuracyCard({
  slices,
  accuracy,
  noun,
  children,
}: {
  slices: Slice[];
  accuracy: string;
  noun: string;
  children: ReactNode;
}) {
  const [active, setActive] = useState<number | null>(null);
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  return (
    <Panel className="flex min-w-0 flex-col p-5">
      <CardTitle>Accuracy Breakdown</CardTitle>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {children}
      </div>
      <div className="mt-3 flex flex-1 flex-col items-center gap-5 sm:flex-row">
        <Ring
          slices={slices}
          active={active}
          onActive={setActive}
          center={accuracy}
          caption="Accuracy"
          className="w-52"
        />
        <div className="flex w-full flex-col gap-2">
          {slices.map((s, i) => {
            const pct = total ? (s.value / total) * 100 : 0;
            return (
              <button
                key={s.name}
                type="button"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(i)}
                className={`rounded-xl border px-3 py-2 text-left text-xs transition ${active === i ? "border-indigo-200 bg-indigo-50/60 shadow-sm" : "border-slate-100"}`}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-slate-600">
                    <i
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.name.replace(` ${noun}`, "")}
                  </span>
                  <span className="font-bold text-slate-900">
                    {int(s.value)} ({pct.toFixed(1)}%)
                  </span>
                </span>
                <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <span
                    className="block h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: s.color }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}

function SpeedCard({
  rows,
  average,
  peak,
  low,
  required,
  unit,
  kdph,
}: {
  rows: Row[];
  average: number | null | undefined;
  peak: number | null;
  low: number | null;
  required: number | null;
  unit: string;
  kdph: number | null | undefined;
}) {
  type Key = "Highest" | "Lowest" | "Average";
  const [view, setView] = useState<Key>("Average");
  const [hover, setHover] = useState<number | null>(null);
  const row = hover != null ? rows[hover] : undefined;
  const values = { Highest: peak, Lowest: low, Average: average };
  const value = row ? row.net : values[view];
  const max = Math.max(peak ?? 0, average ?? 0, required ?? 0, 1) * 1.2;
  const share = (v: number) => Math.min(Math.max(v / max, 0), 1);
  const angle = Math.PI * (1 - share(required ?? 0));
  const tiles: [Key, ReactNode][] = [
    ["Highest", <ArrowUp size={14} className="text-emerald-600" />],
    ["Lowest", <ArrowDown size={14} className="text-rose-600" />],
    ["Average", <Zap size={14} className="text-indigo-600" />],
  ];
  return (
    <Panel className="flex min-w-0 flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <CardTitle>Speed Breakdown</CardTitle>
        <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-mono text-[11px] font-bold text-indigo-700">
          ≈ {int(kdph)} KDPH
        </span>
      </div>
      <div className="relative mx-auto mt-2 w-full max-w-[240px]">
        <svg viewBox="0 0 200 112" className="w-full">
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke={C.grid}
            strokeWidth="16"
            strokeLinecap="round"
          />
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke={C.indigo}
            strokeWidth="16"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={`${share(value ?? 0) * 100} 200`}
            opacity={value ? 1 : 0}
            className="transition-all duration-500"
          />
          {required != null && (
            <line
              x1={100 + 68 * Math.cos(angle)}
              y1={100 - 68 * Math.sin(angle)}
              x2={100 + 92 * Math.cos(angle)}
              y2={100 - 92 * Math.sin(angle)}
              stroke={C.red}
              strokeWidth="3"
            />
          )}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <div className="text-3xl font-extrabold text-slate-900">
            {speedText(value)}{" "}
            <span className="text-sm text-slate-400">{unit}</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-500">
            {row ? row.label : `${view} speed`}
          </div>
        </div>
      </div>
      {required != null && (
        <p className="mt-1 text-center text-[11px] font-semibold text-rose-600">
          Red mark: target {required} {unit}
        </p>
      )}
      <div className="mt-3 flex h-12 items-end justify-center gap-1">
        {rows.map((r, i) => (
          <button
            key={r.minute}
            type="button"
            aria-label={`${r.label}: ${speedText(r.net)} ${unit}`}
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onClick={() => setHover(i)}
            className="flex h-full min-w-0 max-w-[28px] flex-1 items-end"
          >
            <span
              className="block w-full rounded-t transition-all"
              style={{
                height: `${Math.max(share(r.net ?? 0) * 100, 6)}%`,
                backgroundColor: C.indigo,
                opacity: hover === i ? 1 : 0.25,
              }}
            />
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {tiles.map(([key, icon]) => (
          <button
            key={key}
            type="button"
            aria-pressed={view === key}
            onClick={() => setView(key)}
            className={`rounded-xl border p-2 text-center transition hover:shadow-md ${view === key ? "border-indigo-300 bg-indigo-50/60" : "border-slate-100"}`}
          >
            <span className="flex items-center justify-center gap-1 text-[11px] font-semibold text-slate-500">
              {icon}
              {key}
            </span>
            <strong className="text-sm text-slate-900">
              {speedText(values[key])} {unit}
            </strong>
          </button>
        ))}
      </div>
    </Panel>
  );
}

function ErrorCard({ errors }: { errors: ErrorItem[] }) {
  const [selected, setSelected] = useState(0);
  const total = errors.reduce((sum, e) => sum + (e.value ?? 0), 0);
  const current = errors[selected];
  return (
    <Panel className="flex min-w-0 flex-col p-5">
      <div className="flex items-center justify-between gap-2">
        <CardTitle>Error Analysis</CardTitle>
        <span className="rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700">
          {int(total)} total
        </span>
      </div>
      <div className="mt-3 flex flex-1 flex-col justify-between gap-2">
        {errors.map((e, i) => (
          <button
            key={e.label}
            type="button"
            aria-pressed={selected === i}
            onMouseEnter={() => setSelected(i)}
            onClick={() => setSelected(i)}
            className={`rounded-xl border px-3 py-2 text-left text-xs transition ${selected === i ? "border-indigo-200 bg-indigo-50/60 shadow-sm" : "border-slate-100"}`}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600">{e.label}</span>
              <strong className="text-sm text-slate-900">
                {e.value ?? "—"}
              </strong>
            </span>
            <span className="mt-1 block h-2 overflow-hidden rounded-full bg-slate-100">
              <span
                className="block h-full rounded-full transition-all duration-500"
                style={{
                  width: `${total ? ((e.value ?? 0) / total) * 100 : 0}%`,
                  backgroundColor: e.color,
                }}
              />
            </span>
          </button>
        ))}
      </div>
      <div
        className="mt-3 rounded-xl border-l-4 bg-slate-50 px-3 py-2 text-xs text-slate-600"
        style={{ borderColor: current.color }}
      >
        {current.help}
        <strong className="mt-0.5 block text-slate-900">
          {current.value == null
            ? "Not reported for this attempt."
            : total
              ? `${((current.value / total) * 100).toFixed(1)}% of all errors`
              : "No errors in this attempt."}
        </strong>
      </div>
    </Panel>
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
        else {
          const message = getApiErrorMessage(s.reason);
          setError(message);
        }
        if (a.status === "fulfilled") setAnalytics(a.value.analytics);
        else {
          const message = getApiErrorMessage(a.reason);
          setError((current) => current ?? message);
        }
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
      (body?.speedTimeline ?? []).map((p, i) => {
        const start = p.startSeconds ?? i * 60;
        const end = p.endSeconds ?? (i + 1) * 60;
        return {
          minute: p.minute ?? i + 1,
          label: `${minuteLabel(start)}–${minuteLabel(end)}m`,
          at: `${minuteLabel(end)} min`,
          start,
          end,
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
            (isChar
              ? p.cumulativeCorrectCharacters
              : p.cumulativeCorrectWords) ?? null,
        };
      }),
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
  const nets = rows.map((r) => r.net).filter((v): v is number => v != null);
  const accs = rows.map((r) => r.acc).filter((v): v is number => v != null);
  const peak = nets.length ? Math.max(...nets) : null;
  const low = nets.length ? Math.min(...nets) : null;
  const rowsWithNet = rows.filter((r) => r.net != null);
  const fastest = rowsWithNet.filter((r) => r.net === peak)[0];
  const lowRows = rowsWithNet.filter((r) => r.net === low);
  const slowest = lowRows[lowRows.length - 1];

  const counts = isChar ? summary.summary.characters : summary.summary.words;
  const correct = counts?.correct ?? 0;
  const incorrect = counts?.incorrect ?? 0;
  const extra = counts?.extra ?? 0;
  // Breakdown card: passage units never reached also count as missing.
  const missing = counts
    ? Math.max(counts.missing, counts.expected - correct - incorrect, 0)
    : 0;
  // Error cards: only the omissions reported by the backend.
  const omitted = counts?.missing ?? 0;
  const totalTyped = correct + incorrect + extra;
  const totalErrors = incorrect + omitted + extra;

  const slices: Slice[] = [
    { name: `Correct ${noun}`, value: correct, color: C.green },
    { name: `Incorrect ${noun}`, value: incorrect, color: C.red },
    { name: `Missing ${noun}`, value: missing, color: C.amber },
    { name: `Extra ${noun}`, value: extra, color: C.violet },
  ];
  const sliceTotal = slices.reduce((sum, s) => sum + s.value, 0);
  const accuracyText =
    core?.accuracy != null ? `${fmt(core.accuracy, 1)}%` : "—";

  // TODO: set this from your API if it reports transposed (order) errors.
  const transposition: number | null = null;
  const errors: ErrorItem[] = [
    {
      label: "Substitution",
      value: incorrect,
      color: C.red,
      help: "Typed differently from the passage.",
    },
    {
      label: "Omission (Missing)",
      value: omitted,
      color: C.amber,
      help: "In the passage but left out of your typing.",
    },
    {
      label: "Insertion (Extra)",
      value: extra,
      color: C.violet,
      help: "Typed but not in the passage.",
    },
    {
      label: "Transposition (Order)",
      value: transposition,
      color: C.indigo,
      help: "Typed in the wrong order.",
    },
  ];

  const activeTotal =
    (activity?.activeTypingSeconds ?? 0) + (activity?.idleSeconds ?? 0);
  const activePct =
    activity && activeTotal > 0
      ? ((activity.activeTypingSeconds ?? 0) / activeTotal) * 100
      : null;

  const twoCol = "grid grid-cols-1 gap-4 lg:grid-cols-2";
  const card = "min-w-0 p-5";
  const empty =
    "grid h-full place-items-center rounded-lg bg-slate-50 text-xs text-slate-400";

  return (
    <Shell embedded={embedded}>
      <div className="mx-auto w-full max-w-[1400px] space-y-4">
        {(!embedded || (hasWord && hasChar)) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!embedded ? (
              <Link
                to={resultPath}
                state={linkState}
                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-700"
              >
                <ArrowLeft size={14} /> Back to result
              </Link>
            ) : (
              <span />
            )}
            {hasWord && hasChar && (
              <SmallUnitToggle
                metric={metric}
                hasWord={hasWord}
                hasChar={hasChar}
                onChange={changeMetric}
              />
            )}
          </div>
        )}

        {/* row 1: accuracy + speed over time */}
        <div className={twoCol}>
          <AccuracyCard slices={slices} accuracy={accuracyText} noun={noun}>
            <Stat
              icon={<Gauge size={16} className="text-indigo-600" />}
              tone="bg-indigo-50/70"
              value={`${fmt(netAvg)} ${unit}`}
              label={"Typing Speed"}
            />
            <Stat
              icon={<FileText size={16} className="text-emerald-600" />}
              tone="bg-emerald-50/70"
              value={int(totalTyped)}
              label={`Total ${noun}`}
            />
            <Stat
              icon={<AlertTriangle size={16} className="text-rose-600" />}
              tone="bg-rose-50/70"
              value={int(totalErrors)}
              label={"Total Errors"}
            />
          </AccuracyCard>

          <Panel className={`${card} flex flex-col`}>
            <CardTitle>Typing Speed Over Time</CardTitle>
            <div className="mt-3 min-h-[14rem] w-full flex-1">
              {rows.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={rows}
                    margin={{ top: 8, right: 16, left: -8, bottom: 0 }}
                  >
                    <CartesianGrid stroke={C.grid} vertical={false} />
                    <XAxis
                      dataKey="at"
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11 }}
                      tickLine={false}
                      axisLine={false}
                      label={{
                        value: unit,
                        angle: -90,
                        position: "insideLeft",
                        offset: 16,
                        fontSize: 11,
                      }}
                    />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="net"
                      name={`Net Correct ${unit}`}
                      stroke={C.indigo}
                      strokeWidth={2.5}
                      fill="rgba(79,70,229,0.12)"
                      dot={{ r: 3.5 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className={empty}>No interval data for this attempt.</div>
              )}
            </div>
          </Panel>
        </div>

        {/* row 2: speed + trend */}
        <div className={twoCol}>
          <SpeedCard
            key={metric}
            rows={rows}
            average={netAvg}
            peak={peak}
            low={low}
            required={required}
            unit={unit}
            kdph={km?.alignedKdph}
          />

          <Panel className={`${card} flex flex-col`}>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle>
                  {rows.length}-Interval Speed & Accuracy Trend ({unit})
                </CardTitle>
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
            <div className="min-h-[14rem] w-full flex-1">
              {rows.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={rows}
                    margin={{ top: 8, right: 0, left: -20, bottom: 0 }}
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
                        (max: number) =>
                          Math.ceil(Math.max(max, required ?? 0) + 5),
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
                      name={`Gross ${unit}`}
                      stroke={C.slate}
                      strokeWidth={2}
                      dot={rows.length === 1}
                    />
                    <Area
                      yAxisId="y"
                      type="monotone"
                      dataKey="net"
                      name={`Net Correct ${unit}`}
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
                <div className={empty}>No interval data for this attempt.</div>
              )}
            </div>
          </Panel>
        </div>

        {/* row 3: errors + interval volume */}
        <div className={twoCol}>
          <Panel className={`${card} flex flex-col`}>
            <CardTitle>Correct vs Incorrect by Interval</CardTitle>
            <div className="mt-2 min-h-[13rem] w-full flex-1">
              {rows.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={rows}
                    margin={{ top: 4, right: 8, left: -8, bottom: 0 }}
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
                      label={{
                        value: noun,
                        angle: -90,
                        position: "insideLeft",
                        offset: 16,
                        fontSize: 11,
                      }}
                    />
                    <Tooltip cursor={{ fill: "#F3F6FB" }} />
                    <Legend
                      verticalAlign="top"
                      align="right"
                      height={28}
                      iconType="square"
                      wrapperStyle={{ fontSize: 11 }}
                    />
                    <Bar
                      dataKey="correct"
                      name="Correct"
                      fill={C.green}
                      radius={[3, 3, 0, 0]}
                      maxBarSize={22}
                    />
                    <Bar
                      dataKey="incorrect"
                      name="Incorrect"
                      fill={C.red}
                      radius={[3, 3, 0, 0]}
                      maxBarSize={22}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className={empty}>
                  Interval volume was not returned for this attempt.
                </div>
              )}
            </div>
          </Panel>

          <ErrorCard errors={errors} />
        </div>

        {/* keystroke & pause telemetry */}
        <Panel className={`${card} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Keystroke & Pause Activity Telemetry</CardTitle>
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
                    style={{
                      width: `${activePct != null ? 100 - activePct : 0}%`,
                    }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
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
                    <div className="mt-0.5 text-xl font-extrabold">{value}</div>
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

        {/* interval log */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-2 border-b border-slate-200 p-5 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Complete Interval Performance Log</CardTitle>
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
