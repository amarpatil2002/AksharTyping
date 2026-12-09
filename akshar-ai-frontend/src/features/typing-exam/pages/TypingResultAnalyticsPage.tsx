import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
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
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Pie,
  PieChart,
  Radar,
  RadarChart,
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
  yellow: "#f5b82e",
  orange: "#f4553a",
  sky: "#2f8cf0",
};

// Extra per-interval fields returned by the analytics API.
type TimelinePointExtras = {
  startSeconds?: number | null;
  endSeconds?: number | null;
  typedWords?: number | null;
  correctWords?: number | null;
};

// 0 -> "0", 60.04 -> "1", 90 -> "1.5"
function formatMinute(seconds: number): string {
  const value = seconds / 60;
  return Math.abs(value - Math.round(value)) < 0.05
    ? String(Math.round(value))
    : value.toFixed(1);
}

type TimelineRow = {
  minute: string;
  minuteValue: number;
  grossWpm: number | null;
  correctWpm: number | null;
  errors: number;
  typed: number | null;
  correct: number | null;
  startSeconds: number | null;
  endSeconds: number | null;
  accuracy: number | null;
};

export function TypingResultAnalyticsPage() {
  const { examId = "", attemptId = "" } = useParams();
  const location = useLocation();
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
  // Net speed is the correct-words speed. The API's averageWpm is the gross average.
  const speed =
    word?.correctWpm ??
    analytics?.analytics.averageWpm ??
    analytics?.charts.speedSummary.average ??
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
      timeline.map((rawPoint: AnalyticsTimelinePoint, index) => {
        const point = rawPoint as AnalyticsTimelinePoint & TimelinePointExtras;
        return {
          // Each point covers one interval, so label it "0–1m", "1–2m"...
          // The first interval therefore starts at 0 and is never empty.
          minute:
            point.startSeconds != null && point.endSeconds != null
              ? `${formatMinute(point.startSeconds)}–${formatMinute(point.endSeconds)}m`
              : `${Math.max(0, (point.minute ?? index + 1) - 1)}–${point.minute ?? index + 1}m`,
          minuteValue: point.minute ?? index,
          grossWpm: point.grossWpm ?? null,
          correctWpm: point.correctWpm ?? null,
          errors: point.incorrectWords ?? 0,
          typed: point.typedWords ?? null,
          correct: point.correctWords ?? null,
          startSeconds: point.startSeconds ?? null,
          endSeconds: point.endSeconds ?? null,
          accuracy: point.wordAccuracy ?? point.accuracy ?? null,
        };
      }),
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
  const correctSpeeds = timelineRows
    .map((row) => row.correctWpm ?? row.grossWpm)
    .filter((value): value is number => value != null);
  const speedComparison = [
    {
      name: "Lowest",
      value: correctSpeeds.length
        ? Math.min(...correctSpeeds)
        : (lowestSpeed ?? 0),
      color: COLORS.amber,
    },
    { name: "Average", value: speed ?? 0, color: COLORS.blue },
    {
      name: "Highest",
      value: correctSpeeds.length
        ? Math.max(...correctSpeeds)
        : (highestSpeed ?? 0),
      color: COLORS.green,
    },
  ].filter((item) => item.value > 0);

  const requiredSpeed = summary?.examPolicy.speed?.required ?? null;
  const speedUnit = summary?.examPolicy.speed?.unit ?? "WPM";
  const perMinuteSpeed = timelineRows.map((row) => ({
    ...row,
    speedValue: row.correctWpm ?? row.grossWpm,
  }));
  const lostRows = timelineRows
    .filter((row) => row.grossWpm != null && row.correctWpm != null)
    .map((row) => ({
      minute: row.minute,
      correct: row.correctWpm as number,
      lost: Math.max(0, (row.grossWpm as number) - (row.correctWpm as number)),
    }));
  const avgGross = mean(
    timelineRows
      .map((row) => row.grossWpm)
      .filter((value): value is number => value != null),
  );
  const avgLost = mean(lostRows.map((row) => row.lost));
  const halves = (() => {
    const values = timelineRows
      .map((row) => row.correctWpm ?? row.grossWpm)
      .filter((value): value is number => value != null);
    if (values.length < 4) return null;
    const mid = Math.floor(values.length / 2);
    return {
      first: mean(values.slice(0, mid)),
      second: mean(values.slice(mid)),
    };
  })();
  const bestAccuracy = accuracyTimeline.length
    ? accuracyTimeline.reduce((a, b) =>
        (b.accuracy ?? 0) > (a.accuracy ?? 0) ? b : a,
      )
    : null;
  const lowestAccuracy = accuracyTimeline.length
    ? accuracyTimeline.reduce((a, b) =>
        (b.accuracy ?? 101) < (a.accuracy ?? 101) ? b : a,
      )
    : null;
  const laneTotals = {
    incorrect: counts?.incorrect ?? 0,
    missing: counts?.missing ?? 0,
    extra: counts?.extra ?? 0,
  };
  const speedRows = perMinuteSpeed.filter((row) => row.speedValue != null);
  const fastest = speedRows.length
    ? speedRows.reduce((a, b) =>
        (b.speedValue as number) > (a.speedValue as number) ? b : a,
      )
    : null;
  const slowest = speedRows.length
    ? speedRows.reduce((a, b) =>
        (b.speedValue as number) < (a.speedValue as number) ? b : a,
      )
    : null;
  const accuracyDelta =
    accuracyTimeline.length > 1
      ? (accuracyTimeline[accuracyTimeline.length - 1].accuracy as number) -
        (accuracyTimeline[0].accuracy as number)
      : null;
  const accuracyTrend =
    accuracyDelta == null
      ? null
      : Math.abs(accuracyDelta) < 2
        ? "Steady"
        : accuracyDelta > 0
          ? "Improving"
          : "Declining";
  const volumeRows = timelineRows
    .filter((row) => row.typed != null || row.correct != null)
    .map((row) => ({
      minute: row.minute,
      correctWords: row.correct ?? Math.max(0, (row.typed ?? 0) - row.errors),
      incorrectWords: row.errors,
    }));
  const funnelRows = counts
    ? [
        { name: "Passage words", value: counts.expected, color: "#94a3b8" },
        { name: "Words typed", value: counts.typed, color: COLORS.sky },
        { name: "Correct words", value: counts.correct, color: COLORS.green },
      ]
    : [];
  const unfinished =
    !!counts &&
    counts.expected > counts.typed &&
    counts.missing >= 0.8 * (counts.expected - counts.typed);
  const gapRows = [
    { label: "Your net speed", value: speed, color: COLORS.sky },
    {
      label: "If mistakes were fixed",
      value: avgGross > 0 ? avgGross : null,
      color: COLORS.green,
    },
    { label: "Required speed", value: requiredSpeed, color: COLORS.amber },
  ].filter(
    (row): row is { label: string; value: number; color: string } =>
      row.value != null && row.value > 0,
  );
  const gapMax = Math.max(1, ...gapRows.map((row) => row.value));
  const tips: {
    tone: "good" | "warn" | "info";
    title: string;
    text: string;
  }[] = [];
  if (speed != null && requiredSpeed != null) {
    tips.push(
      speed < requiredSpeed
        ? {
            tone: "warn",
            title: `Gain ${(requiredSpeed - speed).toFixed(1)} ${speedUnit}`,
            text: `Your net speed is below the ${requiredSpeed} ${speedUnit} target. Practise short timed passages daily.`,
          }
        : {
            tone: "good",
            title: `${(speed - requiredSpeed).toFixed(1)} ${speedUnit} above target`,
            text: "Keep this margin in the real exam so one bad minute does not fail you.",
          },
    );
  }
  if (avgLost >= 1) {
    tips.push({
      tone: "warn",
      title: `Mistakes cost ~${avgLost.toFixed(1)} ${speedUnit}`,
      text: "Fixing errors lifts net speed more than typing faster. Slow down slightly and keep accuracy high.",
    });
  }
  if (unfinished && counts && completion != null) {
    tips.push({
      tone: "warn",
      title: `Reached ${completion.toFixed(0)}% of the passage`,
      text: `You typed ${counts.typed} of ${counts.expected} words, so ${counts.missing} words were never typed. Typing faster, not slower, is your biggest gain.`,
    });
  } else if (laneTotals.missing > 0) {
    tips.push({
      tone: "info",
      title: `${laneTotals.missing} missing words`,
      text: "Read one phrase ahead and check the line before moving on so no word is skipped.",
    });
  }
  if (laneTotals.extra > 0) {
    tips.push({
      tone: "info",
      title: `${laneTotals.extra} extra words`,
      text: "Avoid repeated or double key presses. Type with a calm, even rhythm.",
    });
  }
  if (laneTotals.incorrect > 0) {
    tips.push({
      tone: "info",
      title: `${laneTotals.incorrect} incorrect words`,
      text: "Note the words you mistyped and practise them separately.",
    });
  }
  if (consistency != null && consistency < 80) {
    tips.push({
      tone: "warn",
      title: "Uneven speed",
      text: "Your speed changed a lot between minutes. Aim for a steady pace instead of bursts.",
    });
  }
  if (halves && halves.second <= halves.first - 3) {
    tips.push({
      tone: "warn",
      title: "Speed dropped later",
      text: "You slowed down in the second half. Build stamina with full-length timed tests.",
    });
  } else if (halves && halves.first <= halves.second - 3) {
    tips.push({
      tone: "info",
      title: "Slow start",
      text: "You warmed up late. Type a short practice passage before the real test.",
    });
  }
  if (!tips.length) {
    tips.push({
      tone: "good",
      title: "Strong attempt",
      text: "Keep practising regularly to hold this level.",
    });
  }
  const visibleTips = tips.slice(0, 5);
  const radarData = [
    { metric: "Speed", value: Math.round(speedProgress ?? 0) },
    { metric: "Accuracy", value: Math.round(accuracy ?? 0) },
    { metric: "Consistency", value: Math.round(consistency ?? 0) },
    { metric: "Completion", value: Math.round(completion ?? 0) },
  ];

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
            state={location.state}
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
      <div className="mx-auto max-w-[1180px]">
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to={ROUTES.typingExamResult(examId, attemptId)}
              state={location.state}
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
              <span className="rounded-full bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-500">
                {timelineRows.length} intervals
              </span>
            </div>
            {timelineRows.length > 1 ? (
              <>
                <div className="h-[270px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={timelineRows}
                      margin={{ top: 16, right: 16, left: -12, bottom: 0 }}
                    >
                      <defs>
                        {[
                          ["gross", COLORS.yellow],
                          ["correct", COLORS.sky],
                          ["errs", COLORS.orange],
                        ].map(([id, color]) => (
                          <linearGradient
                            key={id}
                            id={`speedFill-${id}`}
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor={color}
                              stopOpacity={0.28}
                            />
                            <stop
                              offset="100%"
                              stopColor={color}
                              stopOpacity={0.03}
                            />
                          </linearGradient>
                        ))}
                      </defs>
                      <CartesianGrid stroke="#eef1f6" vertical={false} />
                      <XAxis
                        dataKey="minute"
                        padding={{ left: 14, right: 14 }}
                        tick={{
                          fontSize: 11,
                          fill: COLORS.text,
                          fontWeight: 700,
                        }}
                        axisLine={{ stroke: COLORS.text, strokeWidth: 2 }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{
                          fontSize: 11,
                          fill: COLORS.text,
                          fontWeight: 700,
                        }}
                        axisLine={{ stroke: COLORS.text, strokeWidth: 2 }}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ stroke: "#c9d1de", strokeDasharray: "4 4" }}
                      />
                      {summary.examPolicy.speed?.required != null && (
                        <ReferenceLine
                          y={summary.examPolicy.speed.required}
                          stroke={COLORS.green}
                          strokeDasharray="5 5"
                          label={{
                            value: `Target ${summary.examPolicy.speed.required}`,
                            position: "insideTopRight",
                            fontSize: 10,
                            fill: COLORS.green,
                            fontWeight: 700,
                          }}
                        />
                      )}
                      <Area
                        type="linear"
                        dataKey="grossWpm"
                        name="Gross WPM"
                        stroke={COLORS.yellow}
                        strokeWidth={2.5}
                        fill="url(#speedFill-gross)"
                        dot={makeDot("circle", COLORS.yellow)}
                        activeDot={{ r: 6 }}
                        connectNulls
                      />
                      <Area
                        type="linear"
                        dataKey="correctWpm"
                        name="Correct WPM"
                        stroke={COLORS.sky}
                        strokeWidth={2.5}
                        fill="url(#speedFill-correct)"
                        dot={makeDot("square", COLORS.sky)}
                        activeDot={{ r: 6 }}
                        connectNulls
                      />
                      <Area
                        type="linear"
                        dataKey="errors"
                        name="Errors / min"
                        stroke={COLORS.orange}
                        strokeWidth={2}
                        fill="url(#speedFill-errs)"
                        dot={makeDot("diamond", COLORS.orange)}
                        activeDot={{ r: 6 }}
                        connectNulls
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-5 text-[11px] font-semibold text-slate-600">
                  <LegendMark
                    shape="circle"
                    color={COLORS.yellow}
                    label="Gross WPM"
                  />
                  <LegendMark
                    shape="square"
                    color={COLORS.sky}
                    label="Correct WPM"
                  />
                  <LegendMark
                    shape="diamond"
                    color={COLORS.orange}
                    label="Errors / min"
                  />
                  {summary.examPolicy.speed?.required != null && (
                    <LegendMark
                      shape="dash"
                      color={COLORS.green}
                      label={`Target ${summary.examPolicy.speed.required}`}
                    />
                  )}
                </div>
              </>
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
                <div className="relative h-[220px] min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={nonZeroWordBreakdown}
                        dataKey="value"
                        nameKey="name"
                        innerRadius="58%"
                        outerRadius="84%"
                        paddingAngle={4}
                        cornerRadius={6}
                        stroke="none"
                      >
                        {nonZeroWordBreakdown.map((item) => (
                          <Cell key={item.name} fill={item.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                    <div>
                      <strong className="block text-2xl font-black text-slate-900">
                        {accuracy != null ? `${Math.round(accuracy)}%` : "—"}
                      </strong>
                      <span className="text-[10px] font-bold tracking-[0.1em] text-slate-400">
                        ACCURACY
                      </span>
                    </div>
                  </div>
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
                Performance profile
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Speed, accuracy, consistency and completion on a 0–100 scale
              </p>
            </div>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke={COLORS.grid} />
                  <PolarAngleAxis
                    dataKey="metric"
                    tick={{ fontSize: 11, fill: COLORS.text, fontWeight: 700 }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 100]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    dataKey="value"
                    name="Score"
                    stroke={COLORS.sky}
                    fill={COLORS.sky}
                    fillOpacity={0.22}
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fillOpacity: 1 }}
                  />
                  <Tooltip
                    formatter={(value) => [`${Number(value)}%`, "Score"]}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                Speed vs target by interval
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {requiredSpeed != null
                  ? `Green bars reached the ${requiredSpeed} ${speedUnit} target. Orange bars did not.`
                  : "Correct speed in each minute"}
              </p>
            </div>
            {timelineRows.length > 1 ? (
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={perMinuteSpeed}
                    margin={{ top: 16, right: 52, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid stroke="#eef1f6" vertical={false} />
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
                      allowDecimals={false}
                    />
                    <Tooltip
                      content={<ChartTooltip />}
                      cursor={{ fill: "#f3f6fb" }}
                    />
                    {requiredSpeed != null && (
                      <ReferenceLine
                        y={requiredSpeed}
                        stroke={COLORS.green}
                        strokeDasharray="5 5"
                        label={{
                          value: `Target ${requiredSpeed}`,
                          position: "right",
                          fontSize: 10,
                          fill: COLORS.green,
                          fontWeight: 700,
                        }}
                      />
                    )}
                    <Bar
                      dataKey="speedValue"
                      name="Correct WPM"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={34}
                    >
                      {perMinuteSpeed.map((row) => (
                        <Cell
                          key={row.minute}
                          fill={
                            requiredSpeed == null
                              ? COLORS.sky
                              : (row.speedValue ?? 0) >= requiredSpeed
                                ? COLORS.green
                                : COLORS.amber
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmpty message="Speed by minute appears when the attempt contains at least two recorded intervals." />
            )}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {speedComparison.map((item) => (
                <div
                  key={item.name}
                  className="rounded-lg bg-slate-50 px-3 py-2 text-center"
                >
                  <strong
                    className="block text-base font-black"
                    style={{ color: item.color }}
                  >
                    {item.value.toFixed(1)}
                  </strong>
                  <span className="text-[10px] font-bold tracking-[0.08em] text-slate-400">
                    {item.name.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                Accuracy by interval
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                How much of your typing was correct in each interval
              </p>
            </div>
            {accuracyTimeline.length > 1 ? (
              <>
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={accuracyTimeline}
                      margin={{ top: 16, right: 64, left: -12, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="accuracyFillV3"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor={COLORS.green}
                            stopOpacity={0.3}
                          />
                          <stop
                            offset="100%"
                            stopColor={COLORS.green}
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#eef1f6" vertical={false} />
                      <XAxis
                        dataKey="minute"
                        padding={{ left: 14, right: 14 }}
                        tick={{ fontSize: 10, fill: COLORS.muted }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        ticks={[0, 25, 50, 75, 100]}
                        tickFormatter={(value) => `${value}%`}
                        tick={{ fontSize: 10, fill: COLORS.muted }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      {accuracy != null && (
                        <ReferenceLine
                          y={accuracy}
                          stroke={COLORS.green}
                          strokeDasharray="5 5"
                          label={{
                            value: `Avg ${accuracy.toFixed(1)}%`,
                            position: "right",
                            fontSize: 10,
                            fill: COLORS.green,
                            fontWeight: 700,
                          }}
                        />
                      )}
                      <Area
                        type="monotone"
                        dataKey="accuracy"
                        name="Accuracy"
                        stroke={COLORS.green}
                        strokeWidth={2.5}
                        fill="url(#accuracyFillV3)"
                        dot={makeDot("circle", COLORS.green)}
                        connectNulls
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-emerald-50/70 px-3 py-2 text-center">
                    <strong className="block text-base font-black text-emerald-600">
                      {bestAccuracy?.accuracy?.toFixed(1)}%
                    </strong>
                    <span className="text-[10px] font-bold tracking-[0.08em] text-slate-400">
                      BEST INTERVAL · {bestAccuracy?.minute}
                    </span>
                  </div>
                  <div className="rounded-lg bg-rose-50/70 px-3 py-2 text-center">
                    <strong className="block text-base font-black text-rose-600">
                      {lowestAccuracy?.accuracy?.toFixed(1)}%
                    </strong>
                    <span className="text-[10px] font-bold tracking-[0.08em] text-slate-400">
                      LOWEST INTERVAL · {lowestAccuracy?.minute}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <ChartEmpty message="Accuracy trend appears when at least two accuracy timeline points are recorded." />
            )}
          </section>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                Where your speed is lost
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Each bar is your gross speed: correct part plus the part lost to
                mistakes
              </p>
            </div>
            {lostRows.length > 1 ? (
              <>
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={lostRows}
                      margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#eef1f6" vertical={false} />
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
                        allowDecimals={false}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ fill: "#f3f6fb" }}
                      />
                      <Bar
                        dataKey="correct"
                        name="Correct WPM"
                        stackId="speed"
                        fill={COLORS.green}
                        maxBarSize={34}
                      />
                      <Bar
                        dataKey="lost"
                        name="Lost to mistakes (WPM)"
                        stackId="speed"
                        fill={COLORS.orange}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={34}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-5 text-[11px] font-semibold text-slate-600">
                  <LegendMark
                    shape="square"
                    color={COLORS.green}
                    label="Correct speed"
                  />
                  <LegendMark
                    shape="square"
                    color={COLORS.orange}
                    label="Lost to mistakes"
                  />
                </div>
                <p className="mt-2 text-center text-xs text-slate-500">
                  {avgLost >= 0.5
                    ? `Fixing mistakes could add about ${avgLost.toFixed(1)} ${speedUnit} to your net speed.`
                    : "Almost no speed was lost to mistakes. Great control."}
                </p>
              </>
            ) : (
              <ChartEmpty message="Needs gross and correct speed for at least two intervals." />
            )}
          </section>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                How to improve your speed
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Suggestions based on this attempt
              </p>
            </div>
            {gapRows.length > 1 && (
              <div className="mb-4 space-y-3">
                {gapRows.map((row) => (
                  <BreakdownBar
                    key={row.label}
                    label={row.label}
                    value={(row.value / gapMax) * 100}
                    display={`${row.value.toFixed(1)} ${speedUnit}`}
                    color={row.color}
                  />
                ))}
              </div>
            )}
            <ul className="space-y-2.5">
              {visibleTips.map((tip) => (
                <li
                  key={tip.title}
                  className="flex gap-3 rounded-lg bg-slate-50 px-3 py-2.5"
                >
                  <span
                    className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ${tip.tone === "good" ? "bg-[#22b66b]" : tip.tone === "warn" ? "bg-amber-500" : "bg-blue-500"}`}
                  >
                    {tip.tone === "good" ? (
                      <CheckCircle2 size={14} />
                    ) : tip.tone === "warn" ? (
                      <AlertTriangle size={13} />
                    ) : (
                      <Target size={13} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-slate-800">
                      {tip.title}
                    </div>
                    <p className="text-xs leading-5 text-slate-500">
                      {tip.text}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                Correct and incorrect words by interval
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Words typed in each interval, split into correct and incorrect
              </p>
            </div>
            {volumeRows.length > 0 ? (
              <>
                <div className="h-[250px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={volumeRows}
                      margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid stroke="#eef1f6" vertical={false} />
                      <XAxis
                        dataKey="minute"
                        tick={{
                          fontSize: 11,
                          fill: COLORS.text,
                          fontWeight: 700,
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: COLORS.muted }}
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ fill: "#f3f6fb" }}
                      />
                      <Bar
                        dataKey="correctWords"
                        name="Correct words"
                        stackId="words"
                        fill={COLORS.green}
                        maxBarSize={64}
                      >
                        <LabelList
                          dataKey="correctWords"
                          position="center"
                          formatter={(value: unknown) =>
                            Number(value) > 0 ? String(value) : ""
                          }
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            fill: "#ffffff",
                          }}
                        />
                      </Bar>
                      <Bar
                        dataKey="incorrectWords"
                        name="Incorrect words"
                        stackId="words"
                        fill={COLORS.red}
                        radius={[6, 6, 0, 0]}
                        maxBarSize={64}
                      >
                        <LabelList
                          dataKey="incorrectWords"
                          position="center"
                          formatter={(value: unknown) =>
                            Number(value) > 0 ? String(value) : ""
                          }
                          style={{
                            fontSize: 11,
                            fontWeight: 800,
                            fill: "#ffffff",
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-center gap-5 text-[11px] font-semibold text-slate-600">
                  <LegendMark
                    shape="square"
                    color={COLORS.green}
                    label="Correct words"
                  />
                  <LegendMark
                    shape="square"
                    color={COLORS.red}
                    label="Incorrect words"
                  />
                </div>
              </>
            ) : (
              <ChartEmpty message="Word counts per interval were not returned for this attempt." />
            )}
          </section>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                From passage to correct words
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                How many of the passage words you reached and got right
              </p>
            </div>
            {funnelRows.length > 0 ? (
              <>
                <div className="h-[170px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={funnelRows}
                      layout="vertical"
                      margin={{ top: 4, right: 44, left: 4, bottom: 0 }}
                    >
                      <CartesianGrid horizontal={false} stroke="#eef1f6" />
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={104}
                        tick={{
                          fontSize: 11,
                          fill: COLORS.text,
                          fontWeight: 700,
                        }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        content={<ChartTooltip />}
                        cursor={{ fill: "#f3f6fb" }}
                      />
                      <Bar
                        dataKey="value"
                        name="Words"
                        radius={[0, 8, 8, 0]}
                        barSize={26}
                      >
                        {funnelRows.map((row) => (
                          <Cell key={row.name} fill={row.color} />
                        ))}
                        <LabelList
                          dataKey="value"
                          position="right"
                          style={{
                            fontSize: 12,
                            fontWeight: 800,
                            fill: COLORS.text,
                          }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    {
                      label: unfinished ? "Never typed" : "Missing",
                      value: laneTotals.missing,
                      color: COLORS.amber,
                    },
                    {
                      label: "Incorrect",
                      value: laneTotals.incorrect,
                      color: COLORS.red,
                    },
                    {
                      label: "Extra",
                      value: laneTotals.extra,
                      color: COLORS.purple,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <strong
                        className="block text-lg font-black"
                        style={{ color: item.color }}
                      >
                        {item.value}
                      </strong>
                      <span className="text-[10px] font-bold tracking-[0.08em] text-slate-400">
                        {item.label.toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
                {completion != null && (
                  <p className="mt-3 text-center text-xs text-slate-500">
                    You reached {completion.toFixed(0)}% of the passage.
                  </p>
                )}
              </>
            ) : (
              <ChartEmpty message="Word totals were not returned for this attempt." />
            )}
          </section>

          <section className="min-w-0 rounded-xl border border-slate-100 bg-white p-4 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-5 lg:col-span-2">
            <div className="mb-3">
              <h2 className="text-sm font-extrabold text-slate-800">
                Interval scorecard
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Speed, accuracy and words for every interval of the test
              </p>
            </div>
            {timelineRows.length > 0 ? (
              <>
                <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="rounded-lg bg-emerald-50/70 px-3 py-2">
                    <span className="text-[10px] font-bold tracking-[0.08em] text-slate-400">
                      FASTEST INTERVAL
                    </span>
                    <strong className="block text-lg font-black text-emerald-600">
                      {fastest
                        ? `${fastest.minute} · ${(fastest.speedValue as number).toFixed(1)} ${speedUnit}`
                        : "—"}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-rose-50/70 px-3 py-2">
                    <span className="text-[10px] font-bold tracking-[0.08em] text-slate-400">
                      SLOWEST INTERVAL
                    </span>
                    <strong className="block text-lg font-black text-rose-600">
                      {slowest
                        ? `${slowest.minute} · ${(slowest.speedValue as number).toFixed(1)} ${speedUnit}`
                        : "—"}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-3 py-2">
                    <span className="text-[10px] font-bold tracking-[0.08em] text-slate-400">
                      ACCURACY TREND
                    </span>
                    <strong className="flex items-center gap-1.5 text-lg font-black text-slate-900">
                      {accuracyTrend === "Declining" ? (
                        <TrendingDown size={18} className="text-rose-500" />
                      ) : (
                        <TrendingUp size={18} className="text-emerald-500" />
                      )}
                      {accuracyTrend ?? "—"}
                      {accuracyDelta != null && (
                        <span className="text-xs font-bold text-slate-400">
                          ({accuracyDelta > 0 ? "+" : ""}
                          {accuracyDelta.toFixed(1)} points)
                        </span>
                      )}
                    </strong>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead className="text-[11px] uppercase tracking-wide text-slate-400">
                      <tr>
                        <th className="py-2 pr-3">Interval</th>
                        <th className="py-2 pr-3">Speed</th>
                        <th className="py-2 pr-3">Accuracy</th>
                        <th className="py-2 pr-3">Correct</th>
                        <th className="py-2 pr-3">Incorrect</th>
                        <th className="py-2">Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {perMinuteSpeed.map((row) => (
                        <tr
                          key={row.minute}
                          className="border-t border-slate-100"
                        >
                          <td className="py-2.5 pr-3 font-bold text-slate-800">
                            {row.minute}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-slate-700">
                            {row.speedValue != null
                              ? `${row.speedValue.toFixed(1)} ${speedUnit}`
                              : "—"}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-slate-700">
                            {row.accuracy != null
                              ? `${row.accuracy.toFixed(1)}%`
                              : "—"}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-emerald-600">
                            {row.correct ?? "—"}
                          </td>
                          <td className="py-2.5 pr-3 font-semibold text-rose-600">
                            {row.errors}
                          </td>
                          <td className="py-2.5">
                            {fastest?.minute === row.minute &&
                              timelineRows.length > 1 && (
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                                  Fastest
                                </span>
                              )}
                            {slowest?.minute === row.minute &&
                              timelineRows.length > 1 && (
                                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                                  Slowest
                                </span>
                              )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <ChartEmpty message="Interval data was not returned for this attempt." />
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
              state={location.state}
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

type TipEntry = {
  name?: string | number;
  value?: number | string;
  color?: string;
  stroke?: string;
  fill?: string;
  payload?: Record<string, unknown>;
};

function formatTipValue(name: string, value: number | string | undefined) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  if (name.includes("WPM")) return `${num.toFixed(1)} WPM`;
  if (name.includes("Accuracy")) return `${num.toFixed(1)}%`;
  return Number.isInteger(num) ? String(num) : num.toFixed(1);
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TipEntry>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
      {label != null && label !== "" && (
        <div className="mb-1 font-extrabold text-slate-800">{label}</div>
      )}
      {payload.map((entry, index) => {
        const name = String(entry.name ?? "");
        const color = entry.color ?? entry.stroke ?? entry.fill ?? COLORS.blue;
        return (
          <div
            key={`${name}-${index}`}
            className="flex items-center gap-2 py-0.5 text-slate-600"
          >
            <i
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span>{name}</span>
            <strong className="ml-auto pl-3 text-slate-900">
              {formatTipValue(name, entry.value)}
            </strong>
          </div>
        );
      })}
    </div>
  );
}

type MarkShape = "circle" | "square" | "diamond" | "dash";

function MarkSvg({ shape, color }: { shape: MarkShape; color: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      {shape === "circle" && <circle cx="7" cy="7" r="4.5" fill={color} />}
      {shape === "square" && (
        <rect x="2.5" y="2.5" width="9" height="9" fill={color} />
      )}
      {shape === "diamond" && (
        <path d="M7 1.5 12.5 7 7 12.5 1.5 7Z" fill={color} />
      )}
      {shape === "dash" && (
        <line
          x1="1"
          y1="7"
          x2="13"
          y2="7"
          stroke={color}
          strokeWidth="2"
          strokeDasharray="3 2"
        />
      )}
    </svg>
  );
}

function LegendMark({
  shape,
  color,
  label,
}: {
  shape: MarkShape;
  color: string;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <MarkSvg shape={shape} color={color} />
      {label}
    </span>
  );
}

function makeDot(shape: Exclude<MarkShape, "dash">, color: string) {
  return function Dot(props: { cx?: number; cy?: number }) {
    const { cx, cy } = props;
    if (
      cx == null ||
      cy == null ||
      !Number.isFinite(cx) ||
      !Number.isFinite(cy)
    ) {
      return <g />;
    }
    if (shape === "square") {
      return (
        <rect
          x={cx - 4}
          y={cy - 4}
          width={8}
          height={8}
          fill={color}
          stroke="#fff"
          strokeWidth={1.5}
        />
      );
    }
    if (shape === "diamond") {
      return (
        <path
          d={`M${cx} ${cy - 5.5}L${cx + 5.5} ${cy}L${cx} ${cy + 5.5}L${cx - 5.5} ${cy}Z`}
          fill={color}
          stroke="#fff"
          strokeWidth={1.5}
        />
      );
    }
    return (
      <circle
        cx={cx}
        cy={cy}
        r={4.5}
        fill={color}
        stroke="#fff"
        strokeWidth={1.5}
      />
    );
  };
}

function mean(values: number[]): number {
  return values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : 0;
}
