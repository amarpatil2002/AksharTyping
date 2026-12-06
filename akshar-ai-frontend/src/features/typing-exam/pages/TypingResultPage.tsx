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
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { getApiErrorMessage } from "../../../shared/api/axios";
import { typingExamApi } from "../services/typingExamApi";
import type {
  SubmitResult,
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

type DetailType = "incorrect" | "missing" | "extra";
type DetailRecord = {
  unit?: string;
  type: DetailType;
  index: number;
  expected: string | null;
  typed: string | null;
};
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
  const core = summary?.coreMetrics.word ?? summary?.coreMetrics.hybrid?.word;
  const counts = summary?.summary.words;
  const passed = qualification?.passed ?? null;
  const rawReasons: unknown = qualification?.reasons;
  const reasons: string[] = Array.isArray(rawReasons)
    ? rawReasons.filter(
        (reason: unknown): reason is string => typeof reason === "string",
      )
    : [];
  const examName = state.examName ?? summary?.exam.name ?? "Typing Examination";
  const passageTitle =
    state.passageTitle ?? summary?.passage.title ?? "Typing Passage";
  const elapsed = result?.elapsedSeconds ?? summary?.elapsedSeconds ?? 0;
  const accuracy =
    core?.accuracy ??
    (counts?.typed ? (counts.correct / counts.typed) * 100 : null);
  const analyticsPath = `/typing-exams/${encodeURIComponent(examId)}/results/${encodeURIComponent(attemptId)}/analytics`;
  const expectedText =
    state.expectedText ??
    attemptText?.originalText ??
    attemptText?.attempt?.originalText ??
    attemptText?.passage?.text ??
    "";
  const typedText =
    state.typedText ??
    attemptText?.typedText ??
    attemptText?.attempt?.typedText ??
    "";
  const detailCounts = {
    incorrect: details.incorrect.length,
    missing: details.missing.length,
    extra: details.extra.length,
  };
  const hasDetailRecords =
    detailCounts.incorrect + detailCounts.missing + detailCounts.extra > 0;
  const visibleErrorRecords = (
    activeErrorType === "all"
      ? [...details.incorrect, ...details.missing, ...details.extra]
      : details[activeErrorType]
  ).sort((a, b) => a.index - b.index);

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
          className={`mb-3 flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-4 py-4 sm:px-6 sm:py-4 ${passed === true ? "border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50" : passed === false ? "border-rose-200 bg-gradient-to-r from-rose-50 to-rose-50" : "border-amber-200 bg-amber-50"}`}
        >
          <div className="flex items-center gap-4">
            <div
              className={`grid h-16 w-16 place-items-center rounded-2xl ${passed === true ? "bg-emerald-100 text-emerald-600" : passed === false ? "bg-rose-100 text-rose-600" : "bg-amber-100 text-amber-600"}`}
            >
              {passed === true ? (
                <CheckCircle2 size={38} />
              ) : passed === false ? (
                <XCircle size={38} />
              ) : (
                <AlertTriangle size={38} />
              )}
            </div>
            <div>
              <p
                className={`text-2xl font-black sm:text-3xl ${passed === true ? "text-emerald-800" : passed === false ? "text-rose-800" : "text-amber-800"}`}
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
          <div className="flex items-center gap-3 text-amber-500">
            <Award size={48} />
            <span className="text-xs font-black uppercase tracking-widest text-slate-500">
              Your attempt report
            </span>
          </div>
        </section>

        <section className="mb-3 grid gap-2.5 md:grid-cols-2">
          <div className="rounded-2xl border border-blue-100 bg-white px-5 py-4 shadow-[0_4px_18px_rgba(91,61,180,0.06)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-sm">
              <span className="font-bold text-slate-500">Exam</span>
              <span className="text-right font-black text-slate-900">
                {examName}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 pt-3 text-sm">
              <span className="font-bold text-slate-500">Passage</span>
              <span className="text-right font-semibold text-slate-800">
                {passageTitle}
              </span>
            </div>
          </div>
          <div className="rounded-2xl border border-blue-100 bg-white px-5 py-4 shadow-[0_4px_18px_rgba(91,61,180,0.06)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-sm">
              <span className="font-bold text-slate-500">Attempted on</span>
              <span className="text-right font-semibold text-slate-800">
                {summary?.submittedAt
                  ? new Date(summary.submittedAt).toLocaleString()
                  : "Date not available"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 pt-3 text-sm">
              <span className="font-bold text-slate-500">Duration</span>
              <span className="text-right font-semibold text-slate-800">
                {formatDuration(elapsed)}
              </span>
            </div>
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
          />
          <Metric
            icon={<Target />}
            label="Accuracy"
            value={accuracy != null ? `${accuracy.toFixed(1)}%` : "—"}
            detail="Based on available word metrics"
          />
          <Metric
            icon={<Clock3 />}
            label="Time taken"
            value={formatDuration(elapsed)}
            detail="Recorded attempt duration"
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
          />
        </section>

        <section className="mb-5 grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_4px_18px_rgba(91,61,180,0.06)] sm:p-6">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="text-blue-700" />
              <h2 className="text-lg font-black">Qualification criteria</h2>
            </div>
            <div className="mt-4 space-y-2">
              <Criterion
                label="Minimum typing speed"
                passed={qualification?.speedPassed ?? speed?.passed ?? null}
              />
              <Criterion
                label="Error limit"
                passed={qualification?.errorPassed ?? null}
              />
              <Criterion
                label="Minimum marks"
                passed={qualification?.marksPassed ?? marks?.passed ?? null}
              />
              <Criterion
                label="Attempt status"
                passed={summary?.attempt.status === "SUBMITTED" ? true : null}
              />
            </div>
            {reasons.length > 0 && (
              <div className="mt-4 rounded-2xl bg-rose-50 p-4">
                <p className="text-sm font-black text-rose-800">
                  Areas to improve
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-rose-700">
                  {reasons.map((reason, i) => (
                    <li key={`${reason}-${i}`}>
                      {reason.replace(/_/gu, " ").toLowerCase()}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {error && (
              <p className="mt-3 text-xs text-amber-700">
                Some summary details could not be loaded: {error}
              </p>
            )}
          </div>
          <div className="flex flex-col justify-center rounded-2xl border border-blue-100 bg-white p-5 shadow-[0_4px_18px_rgba(91,61,180,0.06)] sm:p-6">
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
        </section>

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
          ) : expectedText && typedText ? (
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <PassageReviewPanel
                title="Original passage"
                subtitle="Reference text"
                text={expectedText}
                side="expected"
                details={details}
              />
              <PassageReviewPanel
                title="Your typed passage"
                subtitle="Your submitted text"
                text={typedText}
                side="typed"
                details={details}
              />
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              The original or typed passage text is not available. Make sure the
              attempt response includes <code>originalText</code> and{" "}
              <code>typedText</code>, or pass both values in the navigation
              state when opening this result.
            </div>
          )}

          {!detailsLoading && !hasDetailRecords && (
            <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
              No incorrect, missing or extra word records were returned for this
              attempt.
            </p>
          )}
        </section>

        <section className="mt-3 overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-[0_4px_18px_rgba(37,99,235,0.06)]">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <p className="text-xs font-black uppercase tracking-[.18em] text-blue-700">
              Detailed corrections
            </p>
            <h2 className="mt-1 text-xl font-black">
              What was correct and what needs practice?
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Review each recorded word-level difference from your submitted
              passage.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(["all", "incorrect", "missing", "extra"] as const).map(
                (type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setActiveErrorType(type)}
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Position</th>
                    <th className="px-5 py-3">Error type</th>
                    <th className="px-5 py-3">Expected</th>
                    <th className="px-5 py-3">You typed</th>
                    <th className="px-5 py-3">Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleErrorRecords.map((record, index) => (
                    <tr
                      key={`${record.type}-${record.unit ?? "word"}-${record.index}-${index}`}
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
                        {record.expected ?? "—"}
                      </td>
                      <td className="px-5 py-3 font-semibold text-rose-600">
                        {record.typed ?? "—"}
                      </td>
                      <td className="px-5 py-3 text-slate-500">
                        {record.unit ?? "WORD"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center">
              <CheckCircle2 className="mx-auto text-emerald-500" size={28} />
              <p className="mt-2 font-bold text-slate-800">
                {activeErrorType === "all"
                  ? "Excellent — no recorded word errors"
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
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-blue-100 bg-white p-3.5 shadow-[0_4px_14px_rgba(37,99,235,0.06)] sm:p-4">
      <div className="flex items-center gap-2 text-blue-700">
        {icon}
        <span className="text-xs font-bold text-slate-500">{label}</span>
      </div>
      <p className="mt-3 text-2xl font-black">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </div>
  );
}
function Criterion({
  label,
  passed,
}: {
  label: string;
  passed: boolean | null;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm">
      <span className="font-medium text-slate-600">{label}</span>
      <span
        className={`font-black ${passed === true ? "text-emerald-600" : passed === false ? "text-rose-600" : "text-slate-400"}`}
      >
        {passed === true
          ? "Met"
          : passed === false
            ? "Not met"
            : "Not provided"}
      </span>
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
  const words = text.split(/(\s+)/u);
  let wordIndex = 0;
  const incorrectByIndex = new Map(
    details.incorrect.map((record) => [record.index, record]),
  );
  const missingByIndex = new Map(
    details.missing.map((record) => [record.index, record]),
  );
  const extraByIndex = new Map(
    details.extra.map((record) => [record.index, record]),
  );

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
        {words.map((part, partIndex) => {
          if (/^\s+$/u.test(part))
            return <span key={`space-${partIndex}`}>{part}</span>;
          wordIndex += 1;
          const index = wordIndex;
          const incorrect = incorrectByIndex.get(index);
          const missing = missingByIndex.get(index);
          const extra = extraByIndex.get(index);
          let className =
            "rounded px-0.5 py-0.5 text-emerald-700 decoration-emerald-400";
          let titleText = "Correct word";

          if (side === "expected") {
            if (missing) {
              className =
                "rounded bg-amber-100 px-1 py-0.5 font-semibold text-amber-800 underline decoration-amber-500 decoration-dotted";
              titleText = `Missing in your typing${missing.expected ? `: ${missing.expected}` : ""}`;
            } else if (incorrect) {
              className =
                "rounded bg-emerald-50 px-1 py-0.5 font-semibold text-emerald-800 underline decoration-emerald-500";
              titleText = `Expected word; you typed: ${incorrect.typed ?? "different text"}`;
            }
          } else {
            if (incorrect) {
              className =
                "rounded bg-rose-100 px-1 py-0.5 font-semibold text-rose-800 underline decoration-rose-500 decoration-wavy";
              titleText = `Incorrect. Expected: ${incorrect.expected ?? "not available"}`;
            } else if (extra) {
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
            .filter((record) => record.index > wordIndex)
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
