import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CircleX,
  Clipboard,
  Download,
  Share2,
  Gauge,
  Target,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ROUTES } from "../../../app/config/routes";
import { getApiErrorMessage } from "../../../shared/api/axios";
import { typingExamApi } from "../services/typingExamApi";
import type {
  AnalyticsTimelinePoint,
  TypingResultAnalytics,
  TypingResultSummary,
} from "../types/typingExam.types";

const COLORS = {
  blue: "#3978e8",
  green: "#22b66b",
  red: "#e56b75",
  amber: "#e9a23b",
  purple: "#9b61d5",
  text: "#263449",
  muted: "#8994a5",
  grid: "#e9edf3",
};

type TimelineRow = {
  minute: string;
  minuteValue: number;
  grossWpm: number | null;
  correctWpm: number | null;
  errors: number;
  accuracy: number | null;
};

export function TypingResultAnalyticsPage() {
  const { examId = "", attemptId = "" } = useParams();
  const [summary, setSummary] = useState<TypingResultSummary | null>(null);
  const [analytics, setAnalytics] = useState<TypingResultAnalytics | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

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
      .then(([summaryResult, analyticsResult]) => {
        if (!active) return;
        if (summaryResult.status === "fulfilled") {
          setSummary(summaryResult.value.result);
        } else {
          setError(getApiErrorMessage(summaryResult.reason));
        }
        if (analyticsResult.status === "fulfilled") {
          setAnalytics(analyticsResult.value.analytics);
        } else {
          setError(
            (current) => current ?? getApiErrorMessage(analyticsResult.reason),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [attemptId]);

  const word = summary?.coreMetrics.word ?? summary?.coreMetrics.hybrid?.word;
  const counts = summary?.summary.words;
  const timeline = analytics?.analytics.speedTimeline ?? [];
  const speed =
    analytics?.analytics.averageWpm ??
    analytics?.charts.speedSummary.average ??
    word?.correctWpm ??
    null;
  const accuracy =
    analytics?.analytics.averageWordAccuracy ??
    analytics?.analytics.averageAccuracy ??
    word?.accuracy ??
    null;
  const highestSpeed =
    analytics?.analytics.highestWpm ??
    analytics?.charts.speedSummary.highest ??
    null;
  const lowestSpeed =
    analytics?.analytics.lowestWpm ??
    analytics?.charts.speedSummary.lowest ??
    null;
  const qualification = summary?.qualification;
  const passed = qualification?.passed;
  const totalErrors =
    (counts?.incorrect ?? 0) + (counts?.missing ?? 0) + (counts?.extra ?? 0);
  const completion = counts?.expected
    ? Math.min(100, (counts.typed / counts.expected) * 100)
    : null;

  const timelineRows = useMemo<TimelineRow[]>(
    () =>
      timeline.map((point: AnalyticsTimelinePoint, index) => ({
        minute: `${point.minute ?? index}m`,
        minuteValue: point.minute ?? index,
        grossWpm: point.grossWpm ?? null,
        correctWpm: point.correctWpm ?? null,
        errors: point.incorrectWords ?? 0,
        accuracy: point.wordAccuracy ?? point.accuracy ?? null,
      })),
    [timeline],
  );

  const consistency = useMemo(() => {
    const values = timelineRows
      .map((point) => point.correctWpm ?? point.grossWpm)
      .filter(
        (value): value is number => value != null && Number.isFinite(value),
      );
    if (values.length < 2) return null;
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    if (mean <= 0) return null;
    const variance =
      values.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
      values.length;
    const coefficientOfVariation = Math.sqrt(variance) / mean;
    return Math.max(0, Math.min(100, 100 - coefficientOfVariation * 100));
  }, [timelineRows]);

  const speedProgress =
    summary?.examPolicy.speed?.required && speed != null
      ? Math.min(100, (speed / summary.examPolicy.speed.required) * 100)
      : null;

  const wordBreakdown = [
    { name: "Correct", value: counts?.correct ?? 0, color: COLORS.green },
    { name: "Incorrect", value: counts?.incorrect ?? 0, color: COLORS.red },
    { name: "Missing", value: counts?.missing ?? 0, color: COLORS.amber },
    { name: "Extra", value: counts?.extra ?? 0, color: COLORS.purple },
  ];
  const nonZeroWordBreakdown = wordBreakdown.filter((item) => item.value > 0);
  const accuracyTimeline = timelineRows.filter(
    (point) => point.accuracy != null,
  );
  const speedComparison = [
    { name: "Lowest", value: lowestSpeed ?? 0, color: COLORS.amber },
    { name: "Average", value: speed ?? 0, color: COLORS.blue },
    { name: "Highest", value: highestSpeed ?? 0, color: COLORS.green },
  ].filter((item) => item.value > 0);

  const copyResult = useCallback(async () => {
    if (!summary) return;
    const report = [
      `Typing result: ${summary.exam.name}`,
      `Passage: ${summary.passage.title}`,
      `Status: ${qualification?.status ?? "Not calculated"}`,
      `Speed: ${speed != null ? `${speed.toFixed(1)} ${summary.examPolicy.speed?.unit ?? "WPM"}` : "Not available"}`,
      `Accuracy: ${accuracy != null ? `${accuracy.toFixed(1)}%` : "Not available"}`,
      `Correct words: ${counts?.correct ?? 0}`,
      `Incorrect words: ${counts?.incorrect ?? 0}`,
      `Missing words: ${counts?.missing ?? 0}`,
      `Extra words: ${counts?.extra ?? 0}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(
        "Could not copy the result. Please copy the visible values manually.",
      );
    }
  }, [summary, qualification?.status, speed, accuracy, counts]);

  const buildReport = useCallback(() => {
    if (!summary) return "";
    return [
      `Typing result: ${summary.exam.name}`,
      `Passage: ${summary.passage.title}`,
      `Status: ${qualification?.status ?? "Not calculated"}`,
      `Speed: ${speed != null ? `${speed.toFixed(1)} ${summary.examPolicy.speed?.unit ?? "WPM"}` : "Not available"}`,
      `Accuracy: ${accuracy != null ? `${accuracy.toFixed(1)}%` : "Not available"}`,
      `Correct words: ${counts?.correct ?? 0}`,
      `Incorrect words: ${counts?.incorrect ?? 0}`,
      `Missing words: ${counts?.missing ?? 0}`,
      `Extra words: ${counts?.extra ?? 0}`,
      `Time taken: ${formatElapsed(summary.elapsedSeconds)}`,
      `Attempt ID: ${attemptId}`,
    ].join("\\n");
  }, [summary, qualification?.status, speed, accuracy, counts, attemptId]);

  const downloadReport = useCallback(() => {
    const report = buildReport();
    if (!report) return;
    const blob = new Blob([report], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `typing-result-${attemptId.slice(-8) || "report"}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }, [buildReport, attemptId]);

  const shareReport = useCallback(async () => {
    const report = buildReport();
    if (!report) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Typing result - ${summary?.exam.name ?? "Typing test"}`,
          text: report,
        });
        return;
      } catch (shareError) {
        if (shareError instanceof Error && shareError.name === "AbortError")
          return;
      }
    }
    try {
      await navigator.clipboard.writeText(report);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("Sharing is not supported here. Use Download report instead.");
    }
  }, [buildReport, summary?.exam.name]);

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f6f8fb] px-4 text-sm font-semibold text-slate-500">
        Loading your performance report…
      </main>
    );
  }

  if (!summary || !analytics) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f6f8fb] px-4 py-12">
        <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <AlertTriangle className="text-amber-500" size={30} />
          <h1 className="mt-3 text-xl font-extrabold text-slate-900">
            Analytics unavailable
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {error ??
              "The performance report could not be loaded for this attempt."}
          </p>
          <Link
            to={ROUTES.typingExamResult(examId, attemptId)}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            <ArrowLeft size={16} /> Back to result
          </Link>
        </section>
      </main>
    );
  }

  const status =
    passed === true ? "passed" : passed === false ? "failed" : "pending";

  return (
    <main className="min-h-screen bg-[#f5f7fa] px-3 py-4 text-[#263449] sm:px-5 lg:px-7">
      <div className="mx-auto max-w-[1440px]">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to={ROUTES.typingExamResult(examId, attemptId)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-blue-700"
            >
              <ArrowLeft size={15} /> Back to result
            </Link>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Performance Analytics
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {summary.exam.name} <span className="px-1">·</span>{" "}
              {summary.passage.title} <span className="px-1">·</span>{" "}
              {summary.language}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-500 shadow-sm">
            Attempt · {attemptId.slice(-10)}
          </div>
        </header>

        <section
          className={`mb-4 flex items-center gap-3 rounded-xl border px-4 py-4 sm:px-5 ${
            status === "passed"
              ? "border-emerald-100 bg-[#effbf4]"
              : status === "failed"
                ? "border-rose-100 bg-[#fff3f3]"
                : "border-amber-100 bg-[#fff9eb]"
          }`}
        >
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-white ${status === "passed" ? "bg-[#22b66b]" : status === "failed" ? "bg-rose-500" : "bg-amber-500"}`}
          >
            {status === "passed" ? (
              <CheckCircle2 size={23} />
            ) : status === "failed" ? (
              <CircleX size={23} />
            ) : (
              <AlertTriangle size={22} />
            )}
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900">
              {status === "passed"
                ? "Test Passed"
                : status === "failed"
                  ? "Test Not Passed"
                  : "Qualification Not Calculated"}
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {status === "passed"
                ? (qualification?.reasons?.[0] ??
                  "You met the qualifying standard for this test.")
                : status === "failed"
                  ? (qualification?.reasons?.[0] ??
                    "The qualifying standard was not met. Review your performance below.")
                  : "The available result does not confirm a pass or fail status."}
            </p>
          </div>
        </section>

        <section className="mb-4 grid gap-4 lg:grid-cols-[0.72fr_1.5fr]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <MetricPanel
              label="NET SPEED"
              value={speed != null ? speed.toFixed(1) : "—"}
              unit={summary.examPolicy.speed?.unit ?? "WPM"}
              icon={<Gauge size={16} />}
            >
              <div className="mt-3 h-px bg-slate-200" />
              <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                <span>Required speed</span>
                <strong className="font-bold text-slate-700">
                  {summary.examPolicy.speed?.required != null
                    ? `${summary.examPolicy.speed.required} ${summary.examPolicy.speed.unit}`
                    : "Not specified"}
                </strong>
              </div>
            </MetricPanel>
            <MetricPanel
              label="ACCURACY"
              value={accuracy != null ? accuracy.toFixed(1) : "—"}
              unit="%"
              icon={<Target size={16} />}
            >
              <div className="mt-3 flex items-center gap-3">
                <AccuracyRing value={accuracy} />
                <p className="text-xs leading-5 text-slate-500">
                  Word-level accuracy based on the recorded result metrics.
                </p>
              </div>
            </MetricPanel>
          </div>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-slate-800">
                  Speed over time
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Recorded typing speed throughout the attempt
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-500">
                <LegendDot color={COLORS.blue} label="Gross WPM" />
                <LegendDot color={COLORS.green} label="Correct WPM" />
                {summary.examPolicy.speed?.required != null && (
                  <LegendDot
                    color={COLORS.green}
                    label={`Target ${summary.examPolicy.speed.required}`}
                  />
                )}
              </div>
            </div>
            {timelineRows.length > 1 ? (
              <div className="h-[230px] w-full sm:h-[255px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={timelineRows}
                    margin={{ top: 12, right: 12, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="grossWpmFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={COLORS.blue}
                          stopOpacity={0.2}
                        />
                        <stop
                          offset="100%"
                          stopColor={COLORS.blue}
                          stopOpacity={0.015}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      stroke={COLORS.grid}
                      strokeDasharray="3 4"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="minute"
                      tick={{ fontSize: 10, fill: COLORS.muted }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: COLORS.muted }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        border: "1px solid #e6ebf2",
                        borderRadius: 10,
                        fontSize: 12,
                      }}
                      formatter={(value, name) => [
                        `${Number(value).toFixed(1)} WPM`,
                        name === "grossWpm" ? "Gross speed" : "Correct speed",
                      ]}
                    />
                    {summary.examPolicy.speed?.required != null && (
                      <ReferenceLine
                        y={summary.examPolicy.speed.required}
                        stroke={COLORS.green}
                        strokeDasharray="5 5"
                      />
                    )}
                    <Area
                      type="monotone"
                      dataKey="grossWpm"
                      name="grossWpm"
                      stroke={COLORS.blue}
                      strokeWidth={2.7}
                      fill="url(#grossWpmFill)"
                      connectNulls
                      activeDot={{ r: 5 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="correctWpm"
                      name="correctWpm"
                      stroke={COLORS.green}
                      strokeWidth={2}
                      fill="none"
                      connectNulls
                      activeDot={{ r: 4 }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmpty message="A speed trend will appear when the attempt contains at least two recorded intervals." />
            )}
          </section>
        </section>

        <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          <StatTile
            label="CORRECT WORDS"
            value={counts?.correct ?? 0}
            tone="green"
          />
          <StatTile
            label="INCORRECT WORDS"
            value={counts?.incorrect ?? 0}
            tone="red"
          />
          <StatTile
            label="MISSING WORDS"
            value={counts?.missing ?? 0}
            tone="amber"
          />
          <StatTile
            label="EXTRA WORDS"
            value={counts?.extra ?? 0}
            tone="purple"
          />
          <StatTile
            label="TIME TAKEN"
            value={formatElapsed(summary.elapsedSeconds)}
            tone="blue"
          />
        </section>

        <section className="mb-4 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-slate-800">
                Performance breakdown
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                A quick view of your attempt against the available metrics
              </p>
            </div>
            <TrendingUp size={18} className="text-blue-500" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <BreakdownBar
              label="Speed"
              value={speedProgress}
              display={
                speedProgress != null ? `${Math.round(speedProgress)}%` : "—"
              }
              color={COLORS.blue}
            />
            <BreakdownBar
              label="Accuracy"
              value={accuracy}
              display={accuracy != null ? `${Math.round(accuracy)}%` : "—"}
              color={COLORS.green}
            />
            <BreakdownBar
              label="Consistency"
              value={consistency}
              display={
                consistency != null ? `${Math.round(consistency)}%` : "—"
              }
              color={COLORS.amber}
            />
            <BreakdownBar
              label="Completion"
              value={completion}
              display={completion != null ? `${Math.round(completion)}%` : "—"}
              color={COLORS.purple}
            />
          </div>
        </section>

        <section className="mb-4 grid gap-3 lg:grid-cols-2">
          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                Word accuracy breakdown
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Distribution of the words evaluated in this attempt
              </p>
            </div>
            {nonZeroWordBreakdown.length ? (
              <div className="grid min-h-[220px] grid-cols-[minmax(0,1fr)_minmax(110px,0.8fr)] items-center gap-2">
                <div className="h-[220px] min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={nonZeroWordBreakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="58%"
                        outerRadius="84%"
                        paddingAngle={3}
                      >
                        {nonZeroWordBreakdown.map((item) => (
                          <Cell key={item.name} fill={item.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-3">
                  {wordBreakdown.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="flex items-center gap-2 text-slate-500">
                        <i
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <strong className="text-slate-800">{item.value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <ChartEmpty message="Word-level counts are not available for this attempt." />
            )}
          </section>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                Speed comparison
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Lowest, average and highest recorded speed
              </p>
            </div>
            {speedComparison.length ? (
              <div className="h-[230px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={speedComparison}
                    margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke={COLORS.grid}
                      strokeDasharray="3 4"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: COLORS.muted }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: COLORS.muted }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `${Number(value).toFixed(1)} ${summary.examPolicy.speed?.unit ?? "WPM"}`,
                        "Speed",
                      ]}
                    />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={56}>
                      {speedComparison.map((item) => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmpty message="Speed comparison is unavailable because no speed values were returned." />
            )}
          </section>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5 lg:col-span-2">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                Accuracy trend
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Recorded word accuracy across the test intervals
              </p>
            </div>
            {accuracyTimeline.length > 1 ? (
              <div className="h-[210px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={accuracyTimeline}
                    margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="accuracyFill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={COLORS.green}
                          stopOpacity={0.2}
                        />
                        <stop
                          offset="100%"
                          stopColor={COLORS.green}
                          stopOpacity={0.015}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      stroke={COLORS.grid}
                      strokeDasharray="3 4"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="minute"
                      tick={{ fontSize: 10, fill: COLORS.muted }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={(value) => `${value}%`}
                      tick={{ fontSize: 10, fill: COLORS.muted }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `${Number(value).toFixed(1)}%`,
                        "Accuracy",
                      ]}
                    />
                    <Area
                      type="monotone"
                      dataKey="accuracy"
                      stroke={COLORS.green}
                      strokeWidth={2.5}
                      fill="url(#accuracyFill)"
                      connectNulls
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmpty message="Accuracy trend appears when at least two accuracy timeline points are recorded." />
            )}
          </section>
        </section>

        <section
          className={`mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-4 ${status === "passed" ? "border-emerald-100 bg-[#effbf4]" : status === "failed" ? "border-rose-100 bg-[#fff4f4]" : "border-slate-200 bg-white"}`}
        >
          <p className="text-sm text-slate-700">
            <strong className="font-extrabold">
              {status === "passed"
                ? "Congratulations!"
                : status === "failed"
                  ? "Keep practising!"
                  : "Your report is ready."}
            </strong>{" "}
            {speed != null && accuracy != null
              ? `You typed at ${speed.toFixed(1)} ${summary.examPolicy.speed?.unit ?? "WPM"} with ${accuracy.toFixed(1)}% accuracy.`
              : "Review the metrics above to understand your typing performance."}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadReport}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Download size={14} /> Download report
            </button>
            <button
              type="button"
              onClick={() => void shareReport()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Share2 size={14} /> Share result
            </button>
            <button
              type="button"
              onClick={copyResult}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              <Clipboard size={14} /> {copied ? "Copied" : "Copy result"}
            </button>
            <Link
              to={ROUTES.typingExamResult(examId, attemptId)}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700"
            >
              <ArrowLeft size={14} /> Back to result
            </Link>
          </div>
        </section>

        {error && (
          <p className="text-xs text-amber-700">
            Some report data could not be loaded: {error}
          </p>
        )}
        <footer className="pt-1 text-center text-[11px] text-slate-400">
          Report based on the result and analytics data recorded for this
          attempt.
        </footer>
      </div>
    </main>
  );
}

function MetricPanel({
  label,
  value,
  unit,
  icon,
  children,
}: {
  label: string;
  value: string;
  unit: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
      <div className="flex items-center justify-between text-slate-400">
        <span className="text-[10px] font-bold tracking-[0.12em]">{label}</span>
        {icon}
      </div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <strong className="text-4xl font-black tracking-tight text-slate-900">
          {value}
        </strong>
        <span className="text-sm font-medium text-slate-400">{unit}</span>
      </div>
      {children}
    </section>
  );
}

function AccuracyRing({ value }: { value: number | null }) {
  const safeValue = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div
      className="relative grid h-[68px] w-[68px] shrink-0 place-items-center rounded-full"
      style={{
        background: `conic-gradient(${COLORS.green} ${safeValue * 3.6}deg, #e8edf1 0deg)`,
      }}
    >
      <div className="grid h-[54px] w-[54px] place-items-center rounded-full bg-white text-sm font-extrabold text-emerald-700">
        {value != null ? `${Math.round(value)}%` : "—"}
      </div>
    </div>
  );
}

function StatTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: "green" | "red" | "amber" | "purple" | "blue";
}) {
  const styles = {
    green: "text-emerald-600 bg-emerald-50/60",
    red: "text-rose-600 bg-rose-50/60",
    amber: "text-amber-600 bg-amber-50/60",
    purple: "text-purple-600 bg-purple-50/60",
    blue: "text-blue-600 bg-blue-50/60",
  };
  return (
    <div className="rounded-xl border border-slate-100 bg-white px-3 py-4 text-center shadow-[0_2px_12px_rgba(15,23,42,0.025)]">
      <strong
        className={`block text-2xl font-black tabular-nums ${styles[tone].split(" ")[0]}`}
      >
        {value}
      </strong>
      <span className="mt-1 block text-[9px] font-bold tracking-[0.08em] text-slate-400">
        {label}
      </span>
    </div>
  );
}

function BreakdownBar({
  label,
  value,
  display,
  color,
}: {
  label: string;
  value: number | null;
  display: string;
  color: string;
}) {
  const width = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-500">{label}</span>
        <strong className="font-bold text-slate-800">{display}</strong>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${width}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

function ChartEmpty({ message }: { message: string }) {
  return (
    <div className="grid h-[230px] place-items-center rounded-lg bg-slate-50 px-5 text-center text-xs text-slate-400">
      {message}
    </div>
  );
}

function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(safe / 60);
  const remaining = safe % 60;
  return `${minutes}:${String(remaining).padStart(2, "0")}`;
}
