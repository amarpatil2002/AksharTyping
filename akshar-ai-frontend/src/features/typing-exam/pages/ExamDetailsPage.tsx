import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Clock3,
  ExternalLink,
  FileText,
  Gauge,
  Info,
  Keyboard,
  Languages,
  ListChecks,
  LockKeyhole,
  ScrollText,
  Target,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { getAccessToken, getApiErrorMessage } from "../../../shared/api/axios";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import type {
  ExamSpecification,
  TypingPassage,
} from "../types/typingExam.types";
import {
  RULE_STATUS,
  formatMode,
  formatSpeed,
  getHeadlineSpeed,
  getMarksLine,
} from "../utils/examSpecification";
import { countWords, formatDuration, formatLanguage } from "../utils/format";

export function ExamDetailsPage() {
  const { examId = "" } = useParams();
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAccessToken());

  const [startingPassageId, setStartingPassageId] = useState<string | null>(
    null,
  );
  const [startError, setStartError] = useState<string | null>(null);

  // Specification and passages load together.
  const { data, loading, error, reload } = useAsyncData(
    () => typingExamApi.getExamStartData(examId),
    [examId],
  );

  // Ignore data left over from a previously opened exam.
  const details = data && data.exam._id === examId ? data : null;
  const passages = useMemo(() => details?.passages ?? [], [details]);

  const wordCounts = useMemo(
    () =>
      new Map(
        passages.map((passage) => [
          passage._id,
          passage.wordCount ?? countWords(passage.text),
        ]),
      ),
    [passages],
  );

  // Start exactly one server-side attempt before opening the workspace.
  const startPassage = async (passage: TypingPassage) => {
    if (!examId || startingPassageId !== null) return;

    // Guests can only start demo-accessible passages.
    if (!isAuthenticated && passage.guestAccess !== true) {
      navigate(ROUTES.login, {
        state: { from: ROUTES.typingTest(examId, passage._id) },
      });
      return;
    }

    setStartingPassageId(passage._id);
    setStartError(null);

    try {
      // Category and candidate details are validated by the server.
      const result = await typingExamApi.startAttempt({
        examId,
        passageId: passage._id,
      });

      if (!result?.attemptId) {
        throw new Error("The server did not return an attempt ID.");
      }

      sessionStorage.setItem(
        `typing-attempt:${examId}:${passage._id}`,
        result.attemptId,
      );

      navigate(ROUTES.typingTest(examId, passage._id), {
        state: {
          attemptId: result.attemptId,
          durationSeconds: result.durationSeconds,
          startedAt: result.startedAt,
          categoryGroup: result.categoryGroup,
        },
      });
    } catch (failure) {
      setStartError(getApiErrorMessage(failure));
    } finally {
      setStartingPassageId(null);
    }
  };

  const backLink = (
    <Link
      to={ROUTES.typingExams}
      className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
    >
      <ArrowLeft className="h-4 w-4" /> All Examinations
    </Link>
  );

  if (loading || (!details && !error)) {
    return (
      <PageFrame>
        {backLink}
        <div className="mt-4">
          <LoadingState label="Loading exam details..." />
        </div>
      </PageFrame>
    );
  }

  if (error || !details) {
    return (
      <PageFrame>
        {backLink}
        <div className="mt-4">
          <ErrorState
            message={error ?? "This exam could not be loaded."}
            onRetry={reload}
          />
        </div>
      </PageFrame>
    );
  }

  const { exam, specification, timing } = details;
  const { quickFacts, typingRules } = specification;
  const mode = formatMode(specification.qualification.mode);
  const speed = getHeadlineSpeed(specification.speedRequirements);
  const marks = getMarksLine(specification);

  return (
    <PageFrame>
      {backLink}

      {/* ---------------- Header ---------------- */}
      <header className="mt-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip tone="blue">{exam.authority}</Chip>
          <Chip>{formatLanguage(exam.textMetadata.language)}</Chip>
          {mode && <Chip tone="green">{mode}</Chip>}
          {exam.state && exam.state !== "ALL_INDIA" && (
            <Chip tone="amber">{exam.state}</Chip>
          )}
        </div>

        <h1 className="mt-3 text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
          {quickFacts.officialName || exam.name}
        </h1>
        {quickFacts.description && (
          <p className="mt-1 max-w-3xl text-sm text-slate-500">
            {quickFacts.description}
          </p>
        )}

        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <HeaderStat
            icon={<Clock3 className="h-4 w-4" />}
            label="Duration"
            value={formatDuration(timing.durationSeconds)}
          />
          {speed && (
            <HeaderStat
              icon={<Gauge className="h-4 w-4" />}
              label={speed.label}
              value={speed.value}
            />
          )}
          {typingRules.passageWordCount != null && (
            <HeaderStat
              icon={<FileText className="h-4 w-4" />}
              label="Passage"
              value={`${typingRules.passageWordCount} words`}
            />
          )}
          {marks && (
            <HeaderStat
              icon={<Target className="h-4 w-4" />}
              label="Marks"
              value={marks}
            />
          )}
        </dl>
      </header>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* ---------------- Passages (first on mobile) ---------------- */}
        <aside className="order-first lg:order-none lg:col-start-2 lg:row-start-1 lg:sticky lg:top-4 lg:self-start">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-950">
                Practice Passages
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">
                {passages.length}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              Choose a passage to start the{" "}
              {formatDuration(timing.durationSeconds)} test.
            </p>

            {startError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <p>{startError}</p>
              </div>
            )}

            {passages.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500">
                No passages are available for this exam yet.
              </p>
            ) : (
              <ul className="mt-3 max-h-[28rem] space-y-2 overflow-y-auto pr-1">
                {passages.map((passage, index) => (
                  <PassageItem
                    key={passage._id}
                    passage={passage}
                    index={index}
                    words={wordCounts.get(passage._id) ?? 0}
                    locked={!isAuthenticated && passage.guestAccess !== true}
                    starting={startingPassageId === passage._id}
                    disabled={startingPassageId !== null}
                    onStart={() => void startPassage(passage)}
                  />
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* ---------------- Specification ---------------- */}
        <div className="space-y-4 lg:col-start-1 lg:row-start-1">
          <Card icon={<Info className="h-4 w-4" />} title="Quick Facts">
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              <Fact label="Post" value={exam.post} />
              <Fact label="Level" value={quickFacts.examLevel} />
              <Fact label="Nature" value={quickFacts.nature} />
              <Fact
                label="Duration"
                value={formatDuration(timing.durationSeconds)}
              />
              {timing.compensatoryTimeSeconds > 0 && (
                <Fact
                  label="With Extra Time"
                  value={formatDuration(timing.durationWithCompensatorySeconds)}
                />
              )}
              <Fact label="Keyboard" value={typingRules.keyboardLayout} />
              <Fact label="Font" value={typingRules.fontFamily} />
              <Fact label="Maximum Marks" value={quickFacts.maximumMarks} />
              <Fact
                label="Passing Marks"
                value={quickFacts.minimumPassingMarks}
              />
            </dl>
          </Card>

          {specification.speedRequirements.length > 0 && (
            <Card
              icon={<Gauge className="h-4 w-4" />}
              title="Speed Requirement"
            >
              <ul className="space-y-2">
                {specification.speedRequirements.map((item, index) => (
                  <li
                    key={`${item.post}-${item.language}-${index}`}
                    className="rounded-lg bg-[#f8faff] p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-black text-slate-900">
                        {formatSpeed(item.speed)}
                      </span>
                      <Chip
                        tone={
                          item.purpose === "FULL_MARKS_BENCHMARK"
                            ? "amber"
                            : "green"
                        }
                      >
                        {item.purpose === "FULL_MARKS_BENCHMARK"
                          ? "Full-marks benchmark"
                          : "Pass speed"}
                      </Chip>
                    </div>
                    {item.description && (
                      <p className="mt-1 text-xs text-slate-500">
                        {item.description}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <QualificationCard specification={specification} />
          <ScoringCard specification={specification} />
          <ErrorCountingCard specification={specification} />

          {specification.interfaceRules.length > 0 && (
            <Card
              icon={<Keyboard className="h-4 w-4" />}
              title="Test Screen Rules"
            >
              <ul className="divide-y divide-slate-100">
                {specification.interfaceRules.map((rule) => {
                  const status =
                    RULE_STATUS[rule.status] ?? RULE_STATUS.OPTIONAL;
                  return (
                    <li
                      key={rule.feature}
                      className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {rule.feature}
                        </p>
                        {rule.description && (
                          <p className="text-xs text-slate-500">
                            {rule.description}
                          </p>
                        )}
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-bold ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}

          {specification.instructions.length > 0 && (
            <Card
              icon={<ListChecks className="h-4 w-4" />}
              title="Instructions"
            >
              <ol className="list-decimal space-y-1.5 pl-5 text-xs text-slate-600">
                {specification.instructions.map((text, index) => (
                  <li key={`${index}-${text}`}>{text}</li>
                ))}
              </ol>
            </Card>
          )}

          {specification.officialSources.length > 0 && (
            <Card
              icon={<ScrollText className="h-4 w-4" />}
              title="Official Sources"
            >
              <ul className="space-y-1.5 text-xs">
                {specification.officialSources.map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline"
                    >
                      {source.title} <ExternalLink className="h-3 w-3" />
                    </a>
                    {source.type && (
                      <span className="ml-2 text-slate-400">
                        ({source.type})
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </PageFrame>
  );
}

export default ExamDetailsPage;

// ======================================================
// SECTIONS
// ======================================================

function QualificationCard({
  specification,
}: {
  specification: ExamSpecification;
}) {
  const { qualification } = specification;
  const hasContent =
    qualification.description ||
    qualification.minimumMarks != null ||
    qualification.minimumCorrectWords != null ||
    qualification.maximumErrorPercentage != null ||
    qualification.notes.length > 0;

  if (!hasContent) return null;

  return (
    <Card icon={<Target className="h-4 w-4" />} title="How to Qualify">
      {qualification.description && (
        <p className="mb-3 text-xs text-slate-600">
          {qualification.description}
        </p>
      )}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Fact label="Minimum Marks" value={qualification.minimumMarks} />
        <Fact
          label="Minimum Correct Words"
          value={qualification.minimumCorrectWords}
        />
        <Fact
          label="Maximum Errors"
          value={
            qualification.maximumErrorPercentage != null
              ? `${qualification.maximumErrorPercentage}%`
              : null
          }
        />
      </dl>
      <Bullets items={qualification.notes} />
    </Card>
  );
}

function ScoringCard({ specification }: { specification: ExamSpecification }) {
  const { scoring } = specification;
  if (!scoring.enabled) return null;

  return (
    <Card
      icon={<Calculator className="h-4 w-4" />}
      title="How Marks Are Calculated"
    >
      {scoring.formula && (
        <p className="rounded-lg bg-[#f8faff] px-3 py-2 font-mono text-xs font-semibold text-slate-900">
          {scoring.formula}
        </p>
      )}
      {scoring.formulaDescription && (
        <p className="mt-2 text-xs text-slate-600">
          {scoring.formulaDescription}
        </p>
      )}
      {scoring.calculationSteps.length > 0 && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs text-slate-600">
          {scoring.calculationSteps.map((step, index) => (
            <li key={`${index}-${step}`}>{step}</li>
          ))}
        </ol>
      )}
      {scoring.example.explanation && (
        <p className="mt-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-medium text-blue-900">
          Example: {scoring.example.explanation}
        </p>
      )}
      <Bullets items={scoring.notes} />
    </Card>
  );
}

function ErrorCountingCard({
  specification,
}: {
  specification: ExamSpecification;
}) {
  const { errorCounting } = specification;
  const hasContent =
    errorCounting.fullMistakes.length > 0 ||
    errorCounting.halfMistakes.length > 0 ||
    errorCounting.notes.length > 0 ||
    !!errorCounting.formulaDescription;

  if (!hasContent) return null;

  return (
    <Card
      icon={<ClipboardList className="h-4 w-4" />}
      title="How Mistakes Are Counted"
    >
      {errorCounting.method && (
        <p className="mb-3 text-xs text-slate-600">{errorCounting.method}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {errorCounting.fullMistakes.length > 0 && (
          <div>
            <h3 className="mb-1 text-xs font-extrabold text-slate-900">
              Full mistakes
            </h3>
            <Bullets items={errorCounting.fullMistakes} flush />
          </div>
        )}
        {errorCounting.halfMistakes.length > 0 && (
          <div>
            <h3 className="mb-1 text-xs font-extrabold text-slate-900">
              Half mistakes
            </h3>
            <Bullets items={errorCounting.halfMistakes} flush />
          </div>
        )}
      </div>
      {errorCounting.formulaDescription && (
        <p className="mt-3 text-xs text-slate-600">
          {errorCounting.formulaDescription}
        </p>
      )}
      <Bullets items={errorCounting.notes} />
    </Card>
  );
}

// ======================================================
// PASSAGE ITEM
// ======================================================

function PassageItem({
  passage,
  index,
  words,
  locked,
  starting,
  disabled,
  onStart,
}: {
  passage: TypingPassage;
  index: number;
  words: number;
  locked: boolean;
  starting: boolean;
  disabled: boolean;
  onStart: () => void;
}) {
  return (
    <li className="rounded-lg border border-slate-200 p-3 transition hover:border-blue-200">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-bold text-slate-400">
          PASSAGE {String(index + 1).padStart(2, "0")}
        </span>
        <span
          className={`inline-flex items-center gap-1 text-[10px] font-bold ${
            locked ? "text-amber-600" : "text-emerald-600"
          }`}
        >
          {locked ? (
            <LockKeyhole className="h-3 w-3" />
          ) : (
            <CheckCircle2 className="h-3 w-3" />
          )}
          {locked
            ? "Login required"
            : passage.guestAccess
              ? "Demo"
              : "Available"}
        </span>
      </div>

      <h3 className="mt-1 line-clamp-2 text-xs font-extrabold text-slate-900">
        {passage.title}
      </h3>
      <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
        {passage.text}
      </p>

      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
          <Languages className="h-3 w-3 text-slate-400" />
          {words} words
        </span>
        <button
          type="button"
          onClick={onStart}
          disabled={disabled}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {starting ? "Starting..." : locked ? "Unlock" : "Start Test"}
          {starting && (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
          )}
        </button>
      </div>
    </li>
  );
}

// ======================================================
// SMALL UI COMPONENTS
// ======================================================

function PageFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f6f9ff] text-slate-900">
      <main className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6">
        {children}
      </main>
    </div>
  );
}

function Card({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-950">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

const CHIP_TONES = {
  neutral: "bg-slate-100 text-slate-600",
  blue: "bg-blue-50 text-blue-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
} as const;

function Chip({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: keyof typeof CHIP_TONES;
}) {
  return (
    <span
      className={`rounded-md px-2 py-1 text-[10px] font-bold ${CHIP_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

function HeaderStat({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-[10px] font-semibold text-slate-500">{label}</dt>
        <dd className="truncate text-sm font-black text-slate-900">{value}</dd>
      </div>
    </div>
  );
}

// Renders nothing when there is no value, so empty facts never show.
function Fact({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </dt>
      <dd className="mt-0.5 text-xs font-bold text-slate-900">{value}</dd>
    </div>
  );
}

function Bullets({
  items,
  flush = false,
}: {
  items: string[];
  flush?: boolean;
}) {
  if (!items.length) return null;
  return (
    <ul
      className={`list-disc space-y-1 pl-5 text-xs text-slate-600 ${flush ? "" : "mt-3"}`}
    >
      {items.map((item, index) => (
        <li key={`${index}-${item}`}>{item}</li>
      ))}
    </ul>
  );
}
