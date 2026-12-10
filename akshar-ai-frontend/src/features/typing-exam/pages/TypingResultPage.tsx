import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Award,
  ArrowLeft,
  CheckCircle2,
  Clock3,
  Gauge,
  Target,
  TrendingUp,
  XCircle,
  BarChart3,
  RefreshCw,
  Lightbulb,
  Printer,
  Sparkles,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { getApiErrorMessage } from "../../../shared/api/axios";
import { typingExamApi } from "../services/typingExamApi";
import type {
  CountSet,
  DetailErrorType,
  MetricKind,
  SubmitResult,
  TextPosition,
  TypingResultDetailRecord,
  TypingResultSummary,
} from "../types/typingExam.types";
import { formatDuration } from "../utils/format";

type NavigationState = {
  result?: SubmitResult;
  examName?: string;
  passageTitle?: string;
  expectedText?: string;
  typedText?: string;
  idempotent?: boolean;
};

type DetailType = DetailErrorType;
type DetailRecord = TypingResultDetailRecord;
const ROW_STEP = 200;
type AttemptTextResponse = {
  originalText?: string;
  typedText?: string;
  passage?: { text?: string };
  attempt?: { originalText?: string; typedText?: string };
};
type DetailCollection = Record<DetailType, DetailRecord[]>;

const EMPTY_DETAILS: DetailCollection = {
  incorrect: [],
  missing: [],
  extra: [],
};

type ResultPageCache = {
  summary: TypingResultSummary | null;
  attemptText: AttemptTextResponse | null;
  details: DetailCollection;
};

type StoredAttemptText = { expectedText: string; typedText: string };

function attemptTextKey(attemptId: string) {
  return `typing-result-text:${attemptId}`;
}

function readStoredAttemptText(attemptId: string): StoredAttemptText | null {
  if (!attemptId || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(attemptTextKey(attemptId));
    return raw ? (JSON.parse(raw) as StoredAttemptText) : null;
  } catch {
    return null;
  }
}

function writeStoredAttemptText(attemptId: string, value: StoredAttemptText) {
  if (!attemptId || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      attemptTextKey(attemptId),
      JSON.stringify(value),
    );
  } catch {
    // Storage may be unavailable; the result page still works without it.
  }
}

// Returns the first non-empty string, so an empty "" no longer blocks the fallbacks.
function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value;
  }
  return "";
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : undefined;
}

// Reads the passage texts from several possible API response shapes.
function extractAttemptTexts(raw: unknown): {
  expected: string;
  typed: string;
} {
  const top = asRecord(raw);
  const data = asRecord(top?.data);
  const roots = [
    top,
    data,
    asRecord(top?.attempt),
    asRecord(data?.attempt),
    asRecord(top?.result),
    asRecord(data?.result),
  ].filter((root): root is Record<string, unknown> => !!root);

  const expected = firstText(
    ...roots.flatMap((root) => [
      root.originalText,
      root.expectedText,
      root.passageText,
      root.referenceText,
      asRecord(root.passage)?.text,
      asRecord(root.passage)?.content,
    ]),
  );
  const typed = firstText(
    ...roots.flatMap((root) => [
      root.typedText,
      root.submittedText,
      root.userText,
      root.typed,
      root.answer,
    ]),
  );
  return { expected, typed };
}

function resultCacheKey(attemptId: string) {
  return `typing-result-review:${attemptId}`;
}

function readResultCache(attemptId: string): ResultPageCache | null {
  if (!attemptId || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(resultCacheKey(attemptId));
    return raw ? (JSON.parse(raw) as ResultPageCache) : null;
  } catch {
    return null;
  }
}

function writeResultCache(attemptId: string, cache: ResultPageCache) {
  if (!attemptId || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      resultCacheKey(attemptId),
      JSON.stringify(cache),
    );
  } catch {
    // Storage may be unavailable or full; the live page remains usable.
  }
}

async function loadAllDetails(
  attemptId: string,
  type: DetailType,
): Promise<DetailRecord[]> {
  const all: DetailRecord[] = [];
  let page = 1;
  let hasNextPage = true;

  // Fetch every page so the passage highlighting is complete, not just the first 50 errors.
  while (hasNextPage) {
    const response = await typingExamApi.getResultDetails(attemptId, {
      page,
      limit: 100,
      type,
    });
    all.push(...(response.records as DetailRecord[]));
    hasNextPage = response.pagination.hasNextPage;
    page += 1;
    if (page > response.pagination.totalPages + 1) break;
  }

  return all;
}

export function TypingResultPage() {
  const { examId = "", attemptId = "" } = useParams();
  const location = useLocation();
  const state = (location.state ?? {}) as NavigationState;
  const [summary, setSummary] = useState<TypingResultSummary | null>(
    () => readResultCache(attemptId)?.summary ?? null,
  );
  const [details, setDetails] = useState<DetailCollection>(
    () => readResultCache(attemptId)?.details ?? EMPTY_DETAILS,
  );
  const [activeErrorType, setActiveErrorType] = useState<DetailType | "all">(
    "all",
  );
  const [attemptText, setAttemptText] = useState<AttemptTextResponse | null>(
    () => readResultCache(attemptId)?.attemptText ?? null,
  );
  const [detailsLoading, setDetailsLoading] = useState(
    () => !readResultCache(attemptId),
  );
  const [loading, setLoading] = useState(() => !readResultCache(attemptId));
  const [error, setError] = useState<string | null>(null);
  const [storedText] = useState<StoredAttemptText | null>(() =>
    readStoredAttemptText(attemptId),
  );
  const [passageFallback, setPassageFallback] = useState("");
  const [reviewMetric, setReviewMetric] = useState<MetricKind | null>(null);
  const [rowLimit, setRowLimit] = useState(ROW_STEP);

  // Keep the passage and typed text for this attempt, so the result still
  // shows them when it is opened again without navigation state.
  useEffect(() => {
    if (state.expectedText?.trim() && state.typedText?.trim()) {
      writeStoredAttemptText(attemptId, {
        expectedText: state.expectedText,
        typedText: state.typedText,
      });
    }
  }, [attemptId, state.expectedText, state.typedText]);

  // Load summary, saved attempt text and every page of detailed error records.
  useEffect(() => {
    if (!attemptId) {
      setLoading(false);
      setDetailsLoading(false);
      setError("Attempt ID is missing.");
      return;
    }

    let active = true;
    const cached = readResultCache(attemptId);
    setLoading(!cached);
    setDetailsLoading(!cached);

    Promise.allSettled([
      typingExamApi.getResultSummary(attemptId),
      typingExamApi.getAttempt(attemptId),
      loadAllDetails(attemptId, "incorrect"),
      loadAllDetails(attemptId, "missing"),
      loadAllDetails(attemptId, "extra"),
    ])
      .then(
        ([
          summaryResponse,
          attemptResponse,
          incorrectResponse,
          missingResponse,
          extraResponse,
        ]) => {
          if (!active) return;

          const nextSummary =
            summaryResponse.status === "fulfilled"
              ? summaryResponse.value.result
              : (cached?.summary ?? null);
          const nextAttemptText =
            attemptResponse.status === "fulfilled"
              ? (attemptResponse.value as AttemptTextResponse)
              : (cached?.attemptText ?? null);
          const nextDetails: DetailCollection = {
            incorrect:
              incorrectResponse.status === "fulfilled"
                ? incorrectResponse.value
                : (cached?.details.incorrect ?? []),
            missing:
              missingResponse.status === "fulfilled"
                ? missingResponse.value
                : (cached?.details.missing ?? []),
            extra:
              extraResponse.status === "fulfilled"
                ? extraResponse.value
                : (cached?.details.extra ?? []),
          };

          if (summaryResponse.status === "fulfilled") {
            setSummary(nextSummary);
          } else if (!cached?.summary) {
            setError(getApiErrorMessage(summaryResponse.reason));
          }

          if (nextAttemptText) setAttemptText(nextAttemptText);
          setDetails(nextDetails);

          writeResultCache(attemptId, {
            summary: nextSummary,
            attemptText: nextAttemptText,
            details: nextDetails,
          });
        },
      )
      .finally(() => {
        if (active) {
          setLoading(false);
          setDetailsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [attemptId]);

  const result = state.result;
  const qualification = result?.qualification ?? summary?.qualification;
  const speed = result?.speed ?? summary?.examPolicy.speed;
  const marks = result?.marks ?? summary?.examPolicy.marks;
  const wordCore =
    summary?.coreMetrics.word ?? summary?.coreMetrics.hybrid?.word ?? null;
  const charCore =
    summary?.coreMetrics.character ??
    summary?.coreMetrics.hybrid?.character ??
    null;
  const hasWord = !!wordCore;
  const hasChar = !!charCore;
  // WORD exam opens in words, CHARACTER exam opens in characters.
  const metric: MetricKind =
    reviewMetric === "character" && hasChar
      ? "character"
      : reviewMetric === "word" && hasWord
        ? "word"
        : hasWord || !hasChar
          ? "word"
          : "character";
  const isChar = metric === "character";
  const noun = isChar ? "characters" : "words";
  const Noun = isChar ? "Characters" : "Words";
  const speedUnitShort = isChar ? "CPM" : "WPM";
  const core = isChar ? charCore : wordCore;
  const counts: CountSet | null | undefined = isChar
    ? summary?.summary.characters
    : summary?.summary.words;
  const netSpeed = isChar ? charCore?.correctCpm : wordCore?.correctWpm;
  const grossSpeed = isChar ? charCore?.grossCpm : wordCore?.grossWpm;
  const passed = qualification?.passed ?? null;
  const examName = state.examName ?? summary?.exam.name ?? "Typing Examination";
  const passageTitle =
    state.passageTitle ?? summary?.passage.title ?? "Typing Passage";
  const elapsed = result?.elapsedSeconds ?? summary?.elapsedSeconds ?? 0;
  const accuracy =
    core?.accuracy ??
    (counts?.typed ? (counts.correct / counts.typed) * 100 : null);
  const analyticsPath = `/typing-exams/${encodeURIComponent(examId)}/results/${encodeURIComponent(attemptId)}/analytics`;
  const apiTexts = extractAttemptTexts(attemptText);
  const expectedText = firstText(
    state.expectedText,
    storedText?.expectedText,
    apiTexts.expected,
    passageFallback,
  );
  const typedText = firstText(
    state.typedText,
    storedText?.typedText,
    apiTexts.typed,
  );
  const passageTitleForLookup = summary?.passage.title ?? state.passageTitle;

  // Last resort for the original passage: find it in the exam's passage list by title.
  useEffect(() => {
    if (expectedText || loading || !examId || !passageTitleForLookup) return;
    let active = true;
    typingExamApi
      .getExamPassages(examId)
      .then((passages) => {
        if (!active) return;
        const match = (passages as { title?: string; text?: string }[]).find(
          (item) => item.title === passageTitleForLookup,
        );
        if (match?.text) setPassageFallback(match.text);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [expectedText, loading, examId, passageTitleForLookup]);
  // The details API returns WORD and CHARACTER records together.
  const unitName = isChar ? "CHARACTER" : "WORD";
  const byUnit = (list: DetailRecord[]) =>
    list.filter((record) => (record.unit ?? "WORD") === unitName);
  const unitDetails: DetailCollection = {
    incorrect: byUnit(details.incorrect),
    missing: byUnit(details.missing),
    extra: byUnit(details.extra),
  };
  const detailCounts = {
    incorrect: unitDetails.incorrect.length,
    missing: unitDetails.missing.length,
    extra: unitDetails.extra.length,
  };
  const hasDetailRecords =
    detailCounts.incorrect + detailCounts.missing + detailCounts.extra > 0;
  const visibleErrorRecords = (
    activeErrorType === "all"
      ? [...unitDetails.incorrect, ...unitDetails.missing, ...unitDetails.extra]
      : unitDetails[activeErrorType]
  ).sort((a, b) => a.index - b.index);

  const totalErrors = counts
    ? counts.incorrect + counts.missing + counts.extra
    : detailCounts.incorrect + detailCounts.missing + detailCounts.extra;
  const expectedWords = counts?.expected ?? 0;
  const typedWords = counts?.typed ?? 0;
  const completion = expectedWords
    ? Math.min(100, (typedWords / expectedWords) * 100)
    : null;
  // Same rule as the server: errors / the larger of expected and typed.
  const errorBase = Math.max(expectedWords, typedWords);
  const errorRate = errorBase ? (totalErrors / errorBase) * 100 : null;
  const speedProgress =
    speed?.value != null && speed?.required
      ? Math.min(100, (speed.value / speed.required) * 100)
      : null;
  const wordParts = [
    { label: "Correct", value: counts?.correct ?? 0, color: "#22b66b" },
    { label: "Incorrect", value: counts?.incorrect ?? 0, color: "#ef4444" },
    { label: "Missing", value: counts?.missing ?? 0, color: "#f59e0b" },
    { label: "Extra", value: counts?.extra ?? 0, color: "#8b5cf6" },
  ];
  const wordPartsTotal = wordParts.reduce((sum, part) => sum + part.value, 0);

  const allRecords = [
    ...unitDetails.incorrect,
    ...unitDetails.missing,
    ...unitDetails.extra,
  ];
  const HEAT_SEGMENTS = 24;
  const heatBase = Math.max(
    expectedWords,
    ...allRecords.map((r) => r.index),
    1,
  );
  const heat = Array.from({ length: HEAT_SEGMENTS }, (_, seg) => ({
    seg,
    from: Math.floor((seg * heatBase) / HEAT_SEGMENTS) + 1,
    to: Math.floor(((seg + 1) * heatBase) / HEAT_SEGMENTS),
    count: 0,
  }));
  allRecords.forEach((record) => {
    const seg = Math.min(
      HEAT_SEGMENTS - 1,
      Math.max(0, Math.floor(((record.index - 1) / heatBase) * HEAT_SEGMENTS)),
    );
    heat[seg].count += 1;
  });
  const heatMax = Math.max(1, ...heat.map((h) => h.count));
  const worstSegment = heat.reduce(
    (a, b) => (b.count > a.count ? b : a),
    heat[0],
  );

  const insights: { tone: "good" | "warn" | "info"; text: string }[] = [];
  if (speed?.value != null && speed.required != null) {
    insights.push(
      speed.value >= speed.required
        ? {
            tone: "good",
            text: `Your speed is ${(speed.value - speed.required).toFixed(1)} ${speed.unit} above the required ${speed.required} ${speed.unit}.`,
          }
        : {
            tone: "warn",
            text: `You need ${(speed.required - speed.value).toFixed(1)} ${speed.unit} more to reach the required ${speed.required} ${speed.unit}.`,
          },
    );
  }
  if (completion != null && completion < 100) {
    insights.push({
      tone: "info",
      text: `You typed ${completion.toFixed(0)}% of the passage. Finishing the whole passage avoids missing words.`,
    });
  }
  if (totalErrors === 0) {
    insights.push({
      tone: "good",
      text: `No ${isChar ? "character" : "word"} errors were recorded. Excellent control.`,
    });
  } else {
    const biggest = [
      {
        key: "incorrect",
        n: detailCounts.incorrect || counts?.incorrect || 0,
        text: `Incorrect ${noun} are your main issue. Slow down slightly and check each ${isChar ? "character" : "word"}.`,
      },
      {
        key: "missing",
        n: detailCounts.missing || counts?.missing || 0,
        text: `Missing ${noun} are your main issue. Read one phrase ahead so nothing is skipped.`,
      },
      {
        key: "extra",
        n: detailCounts.extra || counts?.extra || 0,
        text: `Extra ${noun} are your main issue. Avoid repeated or double key presses.`,
      },
    ].sort((a, b) => b.n - a.n)[0];
    insights.push({ tone: "warn", text: biggest.text });
    if (worstSegment.count > 1) {
      const place =
        worstSegment.seg < HEAT_SEGMENTS / 3
          ? "first third"
          : worstSegment.seg < (2 * HEAT_SEGMENTS) / 3
            ? "middle"
            : "last third";
      insights.push({
        tone: "info",
        text: `Most mistakes were in the ${place} of the passage (${noun} ${worstSegment.from}–${worstSegment.to}).`,
      });
    }
  }
  const visibleInsights = insights.slice(0, 4);

  if (loading)
    return (
      <main className="grid min-h-[60vh] place-items-center bg-[#f3f7ff] text-sm font-semibold text-slate-500">
        Loading your result…
      </main>
    );
  if (!summary && !result)
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <AlertTriangle className="text-amber-500" size={34} />
          <h1 className="mt-4 text-2xl font-black text-slate-900">
            Result unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {error ?? "We could not load this attempt."}
          </p>
          <Link
            to={ROUTES.typingExams}
            className="mt-6 inline-flex rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white"
          >
            Back to typing exams
          </Link>
        </div>
      </main>
    );

  return (
    <main className="min-h-screen bg-[#f3f7ff] px-3 py-2 text-slate-900 sm:px-5 sm:py-3 lg:px-7">
      <div className="mx-auto max-w-[1240px]">
        <Link
          to={ROUTES.typingExams}
          className="mb-2 inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-blue-700"
        >
          <ArrowLeft size={14} /> Typing Exams{" "}
          <span className="text-slate-300">›</span> Exam Result
        </Link>

        <section
          className={`relative mb-3 overflow-hidden rounded-3xl border p-5 sm:p-7 ${passed === true ? "border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-green-50" : passed === false ? "border-rose-200 bg-gradient-to-br from-rose-50 via-white to-orange-50" : "border-amber-200 bg-gradient-to-br from-amber-50 via-white to-yellow-50"}`}
        >
          <div
            className={`pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full opacity-30 blur-3xl ${passed === true ? "bg-emerald-300" : passed === false ? "bg-rose-300" : "bg-amber-300"}`}
          />
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div className="flex min-w-0 items-center gap-4">
              <div
                className={`grid h-16 w-16 shrink-0 place-items-center rounded-2xl shadow-sm ${passed === true ? "bg-emerald-100 text-emerald-600" : passed === false ? "bg-rose-100 text-rose-600" : "bg-amber-100 text-amber-600"}`}
              >
                {passed === true ? (
                  <CheckCircle2 size={38} />
                ) : passed === false ? (
                  <XCircle size={38} />
                ) : (
                  <AlertTriangle size={38} />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase tracking-[.18em] text-slate-400">
                  Your attempt report
                </p>
                <p
                  className={`text-3xl font-black sm:text-4xl ${passed === true ? "text-emerald-800" : passed === false ? "text-rose-800" : "text-amber-800"}`}
                >
                  {passed === true
                    ? "Qualified"
                    : passed === false
                      ? "Not Qualified"
                      : "Result Not Calculated"}
                </p>
                <p className="mt-1 max-w-xl text-sm text-slate-600">
                  {passed === true
                    ? "You have met the configured examination requirements."
                    : passed === false
                      ? "Review the criteria below to understand where you lost qualification."
                      : "The available result data does not confirm qualification."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-5">
              <ScoreRing
                value={speedProgress}
                center={speed?.value != null ? speed.value.toFixed(0) : "—"}
                caption={`${speed?.unit ?? "WPM"}${speed?.required != null ? ` · target ${speed.required}` : ""}`}
                color="#2563eb"
              />
              <ScoreRing
                value={accuracy}
                center={accuracy != null ? `${Math.round(accuracy)}%` : "—"}
                caption="Accuracy"
                color="#22b66b"
              />
            </div>
          </div>
          <div className="relative mt-5 flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
            <span className="rounded-full border border-slate-200 bg-white/80 px-3 py-1.5">
              {examName}
            </span>
            <span className="rounded-full border border-slate-200 bg-white/80 px-3 py-1.5">
              {passageTitle}
            </span>
            <span className="rounded-full border border-slate-200 bg-white/80 px-3 py-1.5">
              {summary?.submittedAt
                ? new Date(summary.submittedAt).toLocaleString()
                : "Date not available"}
            </span>
            <span className="rounded-full border border-slate-200 bg-white/80 px-3 py-1.5">
              Duration {formatDuration(elapsed)}
            </span>
            <button
              type="button"
              onClick={() => window.print()}
              className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-slate-700 transition hover:bg-slate-50 print:hidden"
            >
              <Printer size={13} /> Print result
            </button>
          </div>
        </section>

        <section className="mb-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            icon={<Gauge />}
            label="Typing speed"
            value={
              speed?.value != null
                ? `${speed.value.toFixed(1)} ${speed.unit}`
                : "—"
            }
            detail={
              speed?.required != null
                ? `Required ${speed.required} ${speed.unit}`
                : "Speed threshold not supplied"
            }
            progress={speedProgress}
            accent="#2563eb"
          />
          <Metric
            icon={<Target />}
            label="Accuracy"
            value={accuracy != null ? `${accuracy.toFixed(1)}%` : "—"}
            detail={`Based on ${isChar ? "character" : "word"} metrics`}
            progress={accuracy}
            accent="#22b66b"
          />
          <Metric
            icon={<Clock3 />}
            label="Time taken"
            value={formatDuration(elapsed)}
            detail="Recorded attempt duration"
            accent="#8b5cf6"
          />
          <Metric
            icon={<Award />}
            label="Marks obtained"
            value={
              marks?.obtained != null
                ? `${marks.obtained} / ${marks.maximum ?? "—"}`
                : "Not applicable"
            }
            detail={
              marks?.minimumPassingMarks != null
                ? `Minimum ${marks.minimumPassingMarks}`
                : "Marks not available"
            }
            progress={
              marks?.obtained != null && marks?.maximum
                ? Math.min(100, (marks.obtained / marks.maximum) * 100)
                : null
            }
            accent="#f59e0b"
          />
        </section>

        <section className="mb-3 grid gap-3 lg:grid-cols-[1.1fr_.9fr]">
          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_4px_18px_rgba(91,61,180,0.06)] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="text-blue-700" />
                <h2 className="text-lg font-black">Your {noun} at a glance</h2>
              </div>
              {hasWord && hasChar && (
                <div
                  role="tablist"
                  aria-label="Result unit"
                  className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-black print:hidden"
                >
                  {(["word", "character"] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      role="tab"
                      aria-selected={metric === kind}
                      onClick={() => {
                        setReviewMetric(kind);
                        setActiveErrorType("all");
                        setRowLimit(ROW_STEP);
                      }}
                      className={`rounded-lg px-3 py-1.5 transition ${metric === kind ? "bg-blue-700 text-white shadow-sm" : "text-slate-500 hover:text-blue-700"}`}
                    >
                      {kind === "word" ? "Words" : "Characters"}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              How the {noun} in this attempt were scored.
            </p>
            <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-slate-100">
              {wordParts.map((part) =>
                part.value > 0 && wordPartsTotal > 0 ? (
                  <div
                    key={part.label}
                    title={`${part.label}: ${part.value}`}
                    style={{
                      width: `${(part.value / wordPartsTotal) * 100}%`,
                      backgroundColor: part.color,
                    }}
                  />
                ) : null,
              )}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {wordParts.map((part) => (
                <div
                  key={part.label}
                  className="rounded-xl bg-slate-50 px-3 py-2.5"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <i
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: part.color }}
                    />
                    {part.label}
                  </div>
                  <p className="mt-0.5 text-xl font-black text-slate-900">
                    {part.value}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {wordPartsTotal
                      ? `${((part.value / wordPartsTotal) * 100).toFixed(1)}%`
                      : "—"}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl border border-slate-100 px-2 py-2">
                <strong className="block text-base font-black text-slate-900">
                  {typedWords} / {expectedWords || "—"}
                </strong>
                <span className="font-bold text-slate-400">{Noun} typed</span>
              </div>
              <div className="rounded-xl border border-slate-100 px-2 py-2">
                <strong className="block text-base font-black text-slate-900">
                  {completion != null ? `${completion.toFixed(0)}%` : "—"}
                </strong>
                <span className="font-bold text-slate-400">Completion</span>
              </div>
              <div className="rounded-xl border border-slate-100 px-2 py-2">
                <strong className="block text-base font-black text-slate-900">
                  {errorRate != null ? `${errorRate.toFixed(1)}%` : "—"}
                </strong>
                <span className="font-bold text-slate-400">Error rate</span>
              </div>
            </div>

            {netSpeed != null && grossSpeed != null && (
              <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl border border-slate-100 px-2 py-2">
                  <strong className="block text-base font-black text-slate-900">
                    {netSpeed.toFixed(1)}
                  </strong>
                  <span className="font-bold text-slate-400">
                    Net {speedUnitShort}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-100 px-2 py-2">
                  <strong className="block text-base font-black text-slate-900">
                    {grossSpeed.toFixed(1)}
                  </strong>
                  <span className="font-bold text-slate-400">
                    Gross {speedUnitShort}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-100 px-2 py-2">
                  <strong className="block text-base font-black text-slate-900">
                    {core?.accuracy != null
                      ? `${core.accuracy.toFixed(1)}%`
                      : "—"}
                  </strong>
                  <span className="font-bold text-slate-400">Accuracy</span>
                </div>
              </div>
            )}

            <div className="mt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-800">
                  Where the mistakes happened
                </h3>
                <span className="text-[11px] text-slate-400">
                  Start to end of passage
                </span>
              </div>
              {detailsLoading ? (
                <div className="mt-2 h-8 animate-pulse rounded-lg bg-slate-100" />
              ) : (
                <>
                  <div className="mt-2 grid grid-cols-[repeat(24,minmax(0,1fr))] gap-1">
                    {heat.map((cell) => (
                      <div
                        key={cell.seg}
                        title={`${Noun} ${cell.from}–${cell.to}: ${cell.count} mistake${cell.count === 1 ? "" : "s"}`}
                        className="h-14 rounded-md"
                        style={{
                          backgroundColor: cell.count
                            ? `rgba(239, 68, 68, ${0.2 + (cell.count / heatMax) * 0.8})`
                            : "#eef2f7",
                        }}
                      />
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] font-semibold text-slate-400">
                    <span>Start</span>
                    <span>Middle</span>
                    <span>End</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                    {["First third", "Middle", "Last third"].map(
                      (label, part) => (
                        <div
                          key={label}
                          className="rounded-xl bg-slate-50 px-2 py-2"
                        >
                          <strong className="block text-base font-black text-slate-900">
                            {heat
                              .slice(
                                (part * HEAT_SEGMENTS) / 3,
                                ((part + 1) * HEAT_SEGMENTS) / 3,
                              )
                              .reduce((sum, cell) => sum + cell.count, 0)}
                          </strong>
                          <span className="font-bold text-slate-400">
                            {label}
                          </span>
                        </div>
                      ),
                    )}
                  </div>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Darker red means more mistakes in that part of the passage.
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_4px_18px_rgba(91,61,180,0.06)] sm:p-6">
              <div className="flex items-center gap-2">
                <Lightbulb className="text-amber-500" />
                <h2 className="text-lg font-black">Quick insights</h2>
              </div>
              <ul className="mt-3 space-y-2">
                {visibleInsights.map((item) => (
                  <li
                    key={item.text}
                    className="flex gap-3 rounded-xl bg-slate-50 px-3 py-2.5"
                  >
                    <span
                      className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ${item.tone === "good" ? "bg-[#22b66b]" : item.tone === "warn" ? "bg-amber-500" : "bg-blue-500"}`}
                    >
                      {item.tone === "good" ? (
                        <CheckCircle2 size={14} />
                      ) : item.tone === "warn" ? (
                        <AlertTriangle size={13} />
                      ) : (
                        <Sparkles size={13} />
                      )}
                    </span>
                    <p className="text-sm leading-6 text-slate-600">
                      {item.text}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-1 flex-col justify-center rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_4px_18px_rgba(91,61,180,0.06)] sm:p-6">
              <div className="flex items-center gap-2">
                <BarChart3 className="text-blue-700" />
                <h2 className="text-lg font-black">Explore your performance</h2>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Open your detailed report to inspect speed changes, accuracy,
                typing volume, error patterns, and interval-by-interval
                performance.
              </p>
              <Link
                to={analyticsPath}
                state={location.state}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-blue-600 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-blue-200 transition hover:-translate-y-0.5"
              >
                View Detailed Analytics <TrendingUp size={17} />
              </Link>
              <Link
                to={ROUTES.typingExamPassageList(examId)}
                className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white px-5 py-3 text-sm font-bold text-blue-700 hover:bg-blue-50"
              >
                Practice another passage <RefreshCw size={16} />
              </Link>
            </div>
          </div>
        </section>

        {!isChar && (
          <section className="mt-3 rounded-2xl border border-blue-100 bg-white p-4 shadow-[0_4px_18px_rgba(37,99,235,0.06)] sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-black uppercase tracking-[.18em] text-blue-700">
                  Passage review
                </p>
                <h2 className="mt-1 text-xl font-black">
                  Your passage, side by side
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Green marks correct words, red marks incorrect substitutions,
                  amber marks omissions, and blue marks extra words. These are
                  loaded from your saved attempt result.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <Legend color="#16a34a" label="Correct" />
                <Legend
                  color="#ef4444"
                  label={`Incorrect ${detailCounts.incorrect}`}
                />
                <Legend
                  color="#f59e0b"
                  label={`Missing ${detailCounts.missing}`}
                />
                <Legend color="#8b5cf6" label={`Extra ${detailCounts.extra}`} />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <DetailCount
                label="Incorrect words"
                value={detailCounts.incorrect}
                tone="red"
              />
              <DetailCount
                label="Missing words"
                value={detailCounts.missing}
                tone="amber"
              />
              <DetailCount
                label="Extra words"
                value={detailCounts.extra}
                tone="blue"
              />
              <DetailCount
                label="Total flagged"
                value={
                  detailCounts.incorrect +
                  detailCounts.missing +
                  detailCounts.extra
                }
                tone="slate"
              />
            </div>

            {detailsLoading ? (
              <div className="mt-4 rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                Loading all word-level corrections…
              </div>
            ) : expectedText || typedText ? (
              <>
                <div
                  className={`mt-4 grid gap-4 ${expectedText && typedText ? "xl:grid-cols-2" : ""}`}
                >
                  {expectedText && (
                    <PassageReviewPanel
                      title="Original passage"
                      subtitle="Reference text"
                      text={expectedText}
                      side="expected"
                      details={unitDetails}
                    />
                  )}
                  {typedText && (
                    <PassageReviewPanel
                      title="Your typed passage"
                      subtitle="Your submitted text"
                      text={typedText}
                      side="typed"
                      details={unitDetails}
                    />
                  )}
                </div>
                {(!expectedText || !typedText) && (
                  <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                    The {!expectedText ? "original" : "typed"} passage text is
                    not available for this attempt, so only the{" "}
                    {!expectedText ? "typed" : "original"} passage is shown.
                  </p>
                )}
              </>
            ) : (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                The original and typed passage text could not be loaded for this
                attempt. Open the result right after submitting, or make sure
                the attempt API returns <code>originalText</code> and{" "}
                <code>typedText</code>.
              </div>
            )}

            {!detailsLoading && !hasDetailRecords && (
              <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
                No incorrect, missing or extra word records were returned for
                this attempt.
              </p>
            )}
          </section>
        )}

        <section className="mt-3 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_4px_18px_rgba(37,99,235,0.06)]">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <p className="text-xs font-black uppercase tracking-[.18em] text-blue-700">
              Detailed corrections
            </p>
            <h2 className="mt-1 text-xl font-black">
              What was correct and what needs practice?
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Review each recorded {isChar ? "character" : "word"}-level
              difference from your submitted passage.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(["all", "incorrect", "missing", "extra"] as const).map(
                (type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      setActiveErrorType(type);
                      setRowLimit(ROW_STEP);
                    }}
                    className={`rounded-xl px-4 py-2 text-xs font-black capitalize transition ${activeErrorType === type ? "bg-blue-700 text-white shadow-sm" : "border border-slate-200 bg-white text-slate-600 hover:bg-blue-50 hover:text-blue-700"}`}
                  >
                    {type === "all" ? "All corrections" : type}
                    {type !== "all"
                      ? ` (${detailCounts[type]})`
                      : ` (${detailCounts.incorrect + detailCounts.missing + detailCounts.extra})`}
                  </button>
                ),
              )}
            </div>
          </div>
          {detailsLoading ? (
            <p className="p-6 text-center text-sm font-medium text-slate-500">
              Loading correction records…
            </p>
          ) : visibleErrorRecords.length ? (
            <div className="max-h-[460px] overflow-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Position</th>
                    <th className="px-5 py-3">Error type</th>
                    <th className="px-5 py-3">Expected</th>
                    <th className="px-5 py-3">You typed</th>
                    <th className="px-5 py-3">Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleErrorRecords
                    .slice(0, rowLimit)
                    .map((record, index) => (
                      <tr
                        key={`${record.type}-${record.unit}-${record.index}-${index}`}
                        className="border-t border-slate-100 hover:bg-blue-50/40"
                      >
                        <td className="px-5 py-3 font-bold text-slate-700">
                          {record.index}
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${record.type === "incorrect" ? "bg-rose-50 text-rose-700" : record.type === "missing" ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}
                          >
                            {record.type === "incorrect"
                              ? "Incorrect / substitution"
                              : record.type === "missing"
                                ? "Missing / omission"
                                : "Extra"}
                          </span>
                        </td>
                        <td className="px-5 py-3 font-semibold text-emerald-700">
                          {showText(record.expected)}
                        </td>
                        <td className="px-5 py-3 font-semibold text-rose-600">
                          {showText(record.typed)}
                        </td>
                        <td className="px-5 py-3 text-slate-500">
                          {record.unit ?? "WORD"}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {visibleErrorRecords.length > rowLimit && (
                <div className="border-t border-slate-100 p-3 text-center">
                  <button
                    type="button"
                    onClick={() => setRowLimit((limit) => limit + ROW_STEP)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-black text-blue-700 hover:bg-blue-50"
                  >
                    Show more ({visibleErrorRecords.length - rowLimit} left)
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 text-center">
              <CheckCircle2 className="mx-auto text-emerald-500" size={28} />
              <p className="mt-2 font-bold text-slate-800">
                {activeErrorType === "all"
                  ? `Excellent — no recorded ${isChar ? "character" : "word"} errors`
                  : `No ${activeErrorType} errors`}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Your result API did not return any records in this category.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Metric({
  icon,
  label,
  value,
  detail,
  progress,
  accent = "#2563eb",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  progress?: number | null;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-[0_4px_14px_rgba(37,99,235,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(37,99,235,0.10)]">
      <div className="flex items-center gap-2.5">
        <span
          className="grid h-9 w-9 place-items-center rounded-xl text-white [&>svg]:h-[18px] [&>svg]:w-[18px]"
          style={{ backgroundColor: accent }}
        >
          {icon}
        </span>
        <span className="text-xs font-bold text-slate-500">{label}</span>
      </div>
      <p className="mt-3 text-2xl font-black">{value}</p>
      {progress != null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full"
            style={{
              width: `${Math.max(0, Math.min(100, progress))}%`,
              backgroundColor: accent,
            }}
          />
        </div>
      )}
      <p className="mt-1.5 text-xs text-slate-500">{detail}</p>
    </div>
  );
}

function ScoreRing({
  value,
  center,
  caption,
  color,
}: {
  value: number | null;
  center: string;
  caption: string;
  color: string;
}) {
  const safe = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className="text-center">
      <div
        className="grid h-[88px] w-[88px] place-items-center rounded-full"
        style={{
          background: `conic-gradient(${color} ${safe * 3.6}deg, #e5eaf2 0deg)`,
        }}
      >
        <div className="grid h-[70px] w-[70px] place-items-center rounded-full bg-white text-lg font-black text-slate-900">
          {center}
        </div>
      </div>
      <p className="mt-1.5 text-[11px] font-bold text-slate-500">{caption}</p>
    </div>
  );
}
function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-slate-600">
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      {label}
    </span>
  );
}

function DetailCount({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "red" | "amber" | "blue" | "slate";
}) {
  const styles = {
    red: "bg-rose-50 text-rose-700 border-rose-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    slate: "bg-slate-50 text-slate-700 border-slate-100",
  };
  return (
    <div className={`rounded-xl border p-3 ${styles[tone]}`}>
      <p className="text-xl font-black">{value}</p>
      <p className="mt-0.5 text-[11px] font-bold">{label}</p>
    </div>
  );
}

// "␣" shows a space, "↵" a new line, so whitespace errors are visible.
function showText(value: string | null): string {
  if (value == null) return "—";
  if (value === "") return "∅";
  if (!value.trim())
    return value.replace(/ /g, "␣").replace(/\n/g, "↵").replace(/\t/g, "⇥");
  return value;
}

function PassageReviewPanel({
  title,
  subtitle,
  text,
  side,
  details,
}: {
  title: string;
  subtitle: string;
  text: string;
  side: "expected" | "typed";
  details: DetailCollection;
}) {
  const parts = text.split(/(\s+)/u);

  // Marks are matched by the exact text offset when the server sends it and
  // the text at that offset really is the recorded word. Otherwise the word
  // number (index) is used, so older results still highlight correctly.
  const byStart = new Map<number, DetailRecord>();
  const byIndex = new Map<number, DetailRecord>();
  const register = (
    record: DetailRecord,
    position: TextPosition | null | undefined,
    word: string | null,
  ) => {
    const valid =
      position &&
      Number.isFinite(position.start) &&
      Number.isFinite(position.end) &&
      word != null &&
      text.slice(position.start, position.end).trim() === word.trim();
    if (valid && position) byStart.set(position.start, record);
    else byIndex.set(record.index, record);
  };

  const list =
    side === "expected"
      ? [...details.missing, ...details.incorrect]
      : [...details.extra, ...details.incorrect];
  list.forEach((record) => {
    if (side === "expected")
      register(record, record.expectedPosition, record.expected);
    else register(record, record.typedPosition, record.typed);
  });

  let wordIndex = 0;
  let offset = 0;

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
        <div>
          <h3 className="text-sm font-black text-slate-900">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        </div>
        <span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-blue-700">
          {side === "expected" ? "Original" : "Submitted"}
        </span>
      </header>
      <div className="max-h-[440px] min-h-56 overflow-y-auto whitespace-pre-wrap break-words p-4 text-sm leading-8 text-slate-700 sm:p-5">
        {parts.map((part, partIndex) => {
          const start = offset;
          offset += part.length;
          if (/^\s+$/u.test(part))
            return <span key={`space-${partIndex}`}>{part}</span>;
          wordIndex += 1;
          const record = byStart.get(start) ?? byIndex.get(wordIndex);
          let className =
            "rounded px-0.5 py-0.5 text-emerald-700 decoration-emerald-400";
          let titleText = "Correct word";

          if (record && side === "expected") {
            if (record.type === "missing") {
              className =
                "rounded bg-amber-100 px-1 py-0.5 font-semibold text-amber-800 underline decoration-amber-500 decoration-dotted";
              titleText = "Missing in your typing";
            } else {
              className =
                "rounded bg-emerald-50 px-1 py-0.5 font-semibold text-emerald-800 underline decoration-emerald-500";
              titleText = `Expected word; you typed: ${record.typed ?? "different text"}`;
            }
          } else if (record && side === "typed") {
            if (record.type === "incorrect") {
              className =
                "rounded bg-rose-100 px-1 py-0.5 font-semibold text-rose-800 underline decoration-rose-500 decoration-wavy";
              titleText = `Incorrect. Expected: ${record.expected ?? "not available"}`;
            } else {
              className =
                "rounded bg-blue-100 px-1 py-0.5 font-semibold text-blue-800 line-through decoration-violet-500";
              titleText = "Extra word";
            }
          }

          return (
            <span
              key={`word-${partIndex}`}
              className={className}
              title={titleText}
            >
              {part}
            </span>
          );
        })}
        {side === "typed" &&
          details.extra
            .filter(
              (record) =>
                !record.typedPosition &&
                record.index > wordIndex &&
                record.typed,
            )
            .map((record) => (
              <span
                key={`extra-tail-${record.index}`}
                className="ml-1 rounded bg-blue-100 px-1 py-0.5 font-semibold text-blue-800"
                title="Extra word"
              >
                {record.typed}
              </span>
            ))}
      </div>
    </article>
  );
}
