import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock3,
  Gauge,
  Target,
  XCircle,
  FileText,
  AlertTriangle,
  TrendingUp,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import type {
  ExamResult,
  TypingResult,
  WordCoreResult,
} from "../types/typingExam.types";
import { formatDuration } from "../utils/format";
import { typingExamApi } from "../services/typingExamApi";
import { getApiErrorMessage } from "../../../shared/api/axios";

type ResultNavigationState = {
  result?: TypingResult;
  examName?: string;
  passageTitle?: string;
  expectedText?: string;
  typedText?: string;
  idempotent?: boolean;
};

function getExamResult(result: TypingResult): ExamResult | null {
  return result.examResult ?? result.officialResult ?? null;
}

function getWordCore(result: TypingResult): WordCoreResult | null {
  return result.coreResult?.word ?? result.coreResult?.hybrid?.word ?? null;
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function displayNumber(value: number | null, decimals = 2): string {
  if (value === null) return "—";
  return value.toFixed(decimals);
}

function formatReason(value: string): string {
  const labels: Record<string, string> = {
    MINIMUM_SPEED_NOT_MET: "Minimum typing speed not achieved",
    MINIMUM_TYPING_SPEED_NOT_MET: "Minimum typing speed not achieved",
    MINIMUM_PASSING_MARKS_NOT_MET: "Minimum passing marks not achieved",
    ERROR_LIMIT_EXCEEDED: "Typing error limit exceeded",
    MINIMUM_CORRECT_WORDS_NOT_MET: "Minimum correct words not achieved",
  };

  return (
    labels[value] ??
    value
      .replace(/[_-]/g, " ")
      .toLowerCase()
      .replace(/^./, (character) => character.toUpperCase())
  );
}

export function TypingResultPage() {
  const { attemptId = "" } = useParams();
  const location = useLocation();

  const state = (location.state ?? {}) as ResultNavigationState;
  const [loadedResult, setLoadedResult] = useState<TypingResult | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!state.result);
  const result = state.result ?? loadedResult;

  useEffect(() => {
    if (state.result || !attemptId) return;
    let active = true;
    setLoading(true);
    typingExamApi.getResult(attemptId)
      .then(({ result: fetchedResult }) => {
        if (active) setLoadedResult(fetchedResult);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(getApiErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [attemptId, state.result]);

  if (!result) {
    return (
      <div className="min-h-screen bg-[#f6f9ff] px-4 py-12">
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <AlertTriangle className="text-amber-500" size={32} />
          <h1 className="mt-4 text-xl font-black text-slate-900">
            {loading ? "Loading result" : "Result unavailable"}
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {loading
              ? "Retrieving your saved result..."
              : loadError ?? "This result may have expired or is no longer available."}
          </p>
          <Link
            to={ROUTES.typingExams}
            className="mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white"
          >
            Go to typing exams
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ResultContent
      result={result}
      attemptId={attemptId}
      examName={
        state.examName ??
        result.examResult?.exam ??
        result.officialResult?.exam ??
        "Typing Examination"
      }
      passageTitle={state.passageTitle ?? "Typing Passage"}
      expectedText={state.expectedText ?? ""}
      typedText={state.typedText ?? ""}
    />
  );
}

function ResultContent({
  result,
  attemptId,
  examName,
  passageTitle,
  expectedText,
  typedText,
}: {
  result: TypingResult;
  attemptId: string;
  examName: string;
  passageTitle: string;
  expectedText: string;
  typedText: string;
}) {
  const examResult = getExamResult(result);
  const core = getWordCore(result);

  const marks = examResult?.marks ?? null;
  const speed = examResult?.speed ?? null;
  const qualification = examResult?.qualification;

  const passed = qualification?.passed ?? null;
  const isMarksExam =
    examResult?.assessmentType === "MARKS_AND_SPEED" ||
    examResult?.assessmentType === "MARKS_ONLY";

  const accuracy = numberValue(core?.accuracy);
  const correctWords = numberValue(core?.correctWords);
  const typedWords = numberValue(core?.typedWords);
  const expectedWords = numberValue(core?.expectedWords);

  const totalErrors =
    numberValue(core?.incorrectWords) !== null ||
    numberValue(core?.missingWords) !== null ||
    numberValue(core?.extraWords) !== null
      ? (core?.incorrectWords ?? 0) +
        (core?.missingWords ?? 0) +
        (core?.extraWords ?? 0)
      : null;

  const reasons = qualification?.reasons ?? [];

  const errorItems = useMemo(
    () => [
      {
        label: "Incorrect / Substitution",
        value: numberValue(core?.incorrectWords) ?? 0,
        color: "bg-red-500",
      },
      {
        label: "Missing / Omission",
        value: numberValue(core?.missingWords) ?? 0,
        color: "bg-amber-500",
      },
      {
        label: "Extra / Insertion",
        value: numberValue(core?.extraWords) ?? 0,
        color: "bg-violet-500",
      },
    ],
    [core],
  );

  const maximumError = Math.max(1, ...errorItems.map((item) => item.value));

  return (
    <div className="min-h-screen bg-[#f6f9ff] px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <main className="mx-auto max-w-7xl">
        <Link
          to={ROUTES.typingExams}
          className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-700"
        >
          <ArrowLeft size={16} />
          Back to exams
        </Link>

        {/* RESULT HEADER */}
        <header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0b1f45] p-5 text-white sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
              Akshar AI · Exam Result
            </p>
            <h1 className="mt-1 text-2xl font-black sm:text-3xl">{examName}</h1>
            <p className="mt-1 text-sm text-blue-100">
              {passageTitle} · {result.language}
            </p>
          </div>

          <div className="rounded-xl bg-white/10 px-4 py-3">
            <p className="text-xs text-blue-200">Attempt ID</p>
            <p className="mt-1 max-w-48 truncate text-sm font-bold">
              {attemptId || result.attemptId}
            </p>
          </div>
        </header>

        {/* QUALIFICATION BANNER */}
        <section
          className={`mb-5 overflow-hidden rounded-2xl border p-5 sm:p-7 ${
            passed === true
              ? "border-emerald-200 bg-emerald-50"
              : passed === false
                ? "border-red-200 bg-red-50"
                : "border-amber-200 bg-amber-50"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                  passed === true
                    ? "bg-emerald-100 text-emerald-600"
                    : passed === false
                      ? "bg-red-100 text-red-600"
                      : "bg-amber-100 text-amber-600"
                }`}
              >
                {passed === true ? (
                  <Award size={30} />
                ) : passed === false ? (
                  <XCircle size={30} />
                ) : (
                  <AlertTriangle size={30} />
                )}
              </div>

              <div>
                <p
                  className={`text-2xl font-black ${
                    passed === true
                      ? "text-emerald-800"
                      : passed === false
                        ? "text-red-800"
                        : "text-amber-800"
                  }`}
                >
                  {passed === true
                    ? "Qualified"
                    : passed === false
                      ? "Not Qualified"
                      : "Result Not Calculated"}
                </p>

                <p className="mt-1 text-sm text-slate-600">
                  {passed === true
                    ? "You have met the configured examination requirements."
                    : passed === false
                      ? "You have not met all configured examination requirements."
                      : "The examination qualification could not be determined."}
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Assessment type
              </p>
              <p className="mt-1 font-black text-slate-800">
                {examResult?.assessmentType?.replace(/_/g, " ") ?? "Unknown"}
              </p>
            </div>
          </div>
        </section>

        {/* MAIN PERFORMANCE CARDS */}
        <section className="mb-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {isMarksExam && (
            <MetricCard
              icon={<Award size={21} />}
              label="Marks obtained"
              value={
                marks?.obtained !== null && marks?.obtained !== undefined
                  ? `${displayNumber(marks.obtained)} / ${marks.maximum ?? "—"}`
                  : "—"
              }
              detail={
                marks?.minimumPassingMarks != null
                  ? `Minimum required: ${marks.minimumPassingMarks}`
                  : "Marks not available"
              }
              color="violet"
            />
          )}

          <MetricCard
            icon={<Gauge size={21} />}
            label="Typing speed"
            value={
              speed?.value != null
                ? `${displayNumber(speed.value)} ${speed.unit}`
                : "—"
            }
            detail={
              speed?.required != null
                ? `Required: ${speed.required} ${speed.unit}`
                : "No speed threshold supplied"
            }
            color="blue"
          />

          <MetricCard
            icon={<Target size={21} />}
            label="Accuracy"
            value={accuracy !== null ? `${displayNumber(accuracy)}%` : "—"}
            detail="Core typing accuracy"
            color="emerald"
          />

          <MetricCard
            icon={<Clock3 size={21} />}
            label="Time taken"
            value={formatDuration(result.elapsedSeconds)}
            detail="Recorded attempt duration"
            color="amber"
          />
        </section>

        {/* QUALIFICATION CRITERIA */}
        <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="text-blue-600" size={20} />
            <h2 className="text-lg font-black">Qualification criteria</h2>
          </div>

          <div className="mt-5 space-y-3">
            {isMarksExam && (
              <CriteriaRow
                label={`Minimum marks: ${marks?.minimumPassingMarks ?? "—"}${marks?.maximum != null ? ` out of ${marks.maximum}` : ""}`}
                passed={marks?.passed ?? null}
                detail={
                  marks?.obtained != null
                    ? `Obtained ${marks.obtained}`
                    : undefined
                }
              />
            )}

            {speed && (
              <CriteriaRow
                label={`Minimum speed: ${speed.required ?? "—"} ${speed.unit}`}
                passed={speed.passed}
                detail={
                  speed.value != null
                    ? `Your speed: ${speed.value} ${speed.unit}`
                    : undefined
                }
              />
            )}

            {examResult?.errors && (
              <>
                <CriteriaRow
                  label={`Maximum allowed errors: ${examResult.errors.allowedCount ?? "—"}`}
                  passed={examResult.errors.passed ?? null}
                  detail={`Your errors: ${examResult.errors.count ?? "—"}`}
                />

                {examResult.errors.correctWordsPassed !== undefined && (
                  <CriteriaRow
                    label={`Minimum correct words: ${examResult.errors.requiredCorrectWords ?? "—"}`}
                    passed={examResult.errors.correctWordsPassed}
                    detail={`Your correct words: ${examResult.errors.correctWords ?? "—"}`}
                  />
                )}
              </>
            )}

            {reasons.length > 0 && (
              <div className="mt-4 rounded-xl bg-red-50 p-4">
                <p className="text-sm font-bold text-red-800">
                  Requirements not met
                </p>
                <ul className="mt-2 space-y-1">
                  {reasons.map((reason, index) => (
                    <li
                      key={`${reason}-${index}`}
                      className="text-sm text-red-700"
                    >
                      • {formatReason(reason)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* PERFORMANCE OVERVIEW */}
        <section className="mb-5 grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-black">Performance overview</h2>

            <div className="mt-6 flex flex-wrap items-center gap-7">
              <div
                className="relative flex h-36 w-36 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#10b981 ${
                    Math.max(0, Math.min(100, accuracy ?? 0)) * 3.6
                  }deg, #e2e8f0 0deg)`,
                }}
              >
                <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white">
                  <span className="text-2xl font-black text-slate-900">
                    {accuracy !== null ? `${displayNumber(accuracy)}%` : "—"}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">
                    Accuracy
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-4">
                <OverviewValue label="Correct words" value={correctWords} />
                <OverviewValue label="Total words typed" value={typedWords} />
                <OverviewValue label="Expected words" value={expectedWords} />
                <OverviewValue label="Total errors" value={totalErrors} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="font-black">Error analysis</h2>
            <p className="mt-1 text-xs text-slate-500">
              Breakdown from the core word comparison
            </p>

            <div className="mt-6 space-y-5">
              {errorItems.map((item) => (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-slate-600">
                      {item.label}
                    </span>
                    <span className="font-black text-slate-900">
                      {item.value}
                    </span>
                  </div>

                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{
                        width: `${(item.value / maximumError) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* WORD DISTRIBUTION */}
        <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <TrendingUp size={20} className="text-blue-600" />
            <h2 className="font-black">Typing performance distribution</h2>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <DistributionCard
              label="Correct"
              value={core?.correctWords ?? 0}
              color="bg-emerald-500"
            />
            <DistributionCard
              label="Incorrect"
              value={core?.incorrectWords ?? 0}
              color="bg-red-500"
            />
            <DistributionCard
              label="Missing"
              value={core?.missingWords ?? 0}
              color="bg-amber-500"
            />
            <DistributionCard
              label="Extra"
              value={core?.extraWords ?? 0}
              color="bg-violet-500"
            />
          </div>
        </section>

        {/* TEXT COMPARISON */}
        {(expectedText || typedText) && (
          <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <FileText size={20} className="text-blue-600" />
              <h2 className="font-black">Typed text comparison</h2>
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              <TextPanel
                title="Original passage"
                text={expectedText}
                variant="original"
              />
              <TextPanel title="Your typing" text={typedText} variant="typed" />
            </div>

            <p className="mt-3 text-xs text-slate-500">
              These panels show the submitted text. Word-level highlighting
              requires alignment details from the core engine.
            </p>
          </section>
        )}

        {/* VERIFICATION */}
        {examResult?.verification && (
          <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-black">Calculation verification</h2>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  examResult.verification.officialCalculationAvailable
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {examResult.verification.officialCalculationAvailable
                  ? "Official calculation verified"
                  : "Application calculation · Official formula not verified"}
              </span>

              {examResult.policyStatus && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                  {examResult.policyStatus}
                </span>
              )}
            </div>

            {examResult.verification.reason && (
              <p className="mt-3 text-sm leading-6 text-slate-500">
                {examResult.verification.reason}
              </p>
            )}
          </section>
        )}

        {/* ACTIONS */}
        <div className="flex flex-wrap gap-3">
          <Link
            to={ROUTES.typingExams}
            className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700"
          >
            Explore other exams
          </Link>

          <Link
            to={ROUTES.typingExams}
            className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Back to exams
          </Link>
        </div>
      </main>
    </div>
  );
}

// ======================================================
// REUSABLE COMPONENTS
// ======================================================

function MetricCard({
  icon,
  label,
  value,
  detail,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
  color: "violet" | "blue" | "emerald" | "amber";
}) {
  const colors = {
    violet: "bg-violet-50 text-violet-600",
    blue: "bg-blue-50 text-blue-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${colors[color]}`}
        >
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-500">{label}</p>
          <p className="mt-1 break-words text-xl font-black text-slate-900">
            {value}
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">{detail}</p>
    </div>
  );
}

function CriteriaRow({
  label,
  passed,
  detail,
}: {
  label: string;
  passed: boolean | null;
  detail?: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
      <div>
        <p className="text-sm font-semibold text-slate-700">{label}</p>
        {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
      </div>

      <span
        className={`rounded-full px-3 py-1 text-xs font-bold ${
          passed === true
            ? "bg-emerald-100 text-emerald-700"
            : passed === false
              ? "bg-red-100 text-red-700"
              : "bg-slate-100 text-slate-600"
        }`}
      >
        {passed === true
          ? "Met"
          : passed === false
            ? "Not met"
            : "Not available"}
      </span>
    </div>
  );
}

function OverviewValue({
  label,
  value,
}: {
  label: string;
  value: number | null;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 last:border-0">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <span className="text-sm font-black text-slate-900">{value ?? "—"}</span>
    </div>
  );
}

function DistributionCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <div className={`mb-3 h-1.5 w-10 rounded-full ${color}`} />
      <p className="text-xs font-semibold text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-black text-slate-900">{value}</p>
    </div>
  );
}

function TextPanel({
  title,
  text,
  variant,
}: {
  title: string;
  text: string;
  variant: "original" | "typed";
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div
        className={`px-4 py-3 text-sm font-bold ${
          variant === "original"
            ? "bg-blue-50 text-blue-800"
            : "bg-emerald-50 text-emerald-800"
        }`}
      >
        {title}
      </div>

      <div className="max-h-72 overflow-y-auto whitespace-pre-wrap p-4 text-sm leading-7 text-slate-700">
        {text || "Text unavailable"}
      </div>
    </div>
  );
}
