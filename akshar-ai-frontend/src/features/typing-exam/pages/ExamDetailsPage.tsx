import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { typingExamApi } from "../api/typingExam.api";
import {
  Badge,
  BulletList,
  ErrorState,
  Fact,
  Section,
  SkeletonBlock,
} from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { typingRoutes } from "../routes/typing.routes";
import type {
  ExamSpecification,
  TypingPassage,
} from "../types/typingExam.types";
import {
  capitalize,
  countWords,
  formatDuration,
  formatMode,
  formatSpeed,
  getErrorMessage,
  isNotFound,
} from "../utils/typingExam.utils";

const RULE_TONE = {
  REQUIRED: "blue",
  ALLOWED: "green",
  NOT_ALLOWED: "red",
  OPTIONAL: "neutral",
} as const;

const RULE_LABEL: Record<string, string> = {
  REQUIRED: "Required",
  ALLOWED: "Allowed",
  NOT_ALLOWED: "Not allowed",
  OPTIONAL: "Optional",
};

export default function ExamDetailPage() {
  const { examId = "" } = useParams<{ examId: string }>();
  const navigate = useNavigate();

  // Specification + passages are fetched in parallel.
  const { data, loading, error, reload } = useAsync(
    (signal) => typingExamApi.getExamStartData(examId, { signal }),
    [examId],
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedId(null);
    setStartError(null);
  }, [examId]);

  const passages = data?.passages ?? [];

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

  const activePassageId =
    selectedId && passages.some((passage) => passage._id === selectedId)
      ? selectedId
      : (passages[0]?._id ?? null);

  async function handleStart() {
    if (!data || !activePassageId || starting) return;

    const passage = passages.find((item) => item._id === activePassageId);
    if (!passage) return;

    setStarting(true);
    setStartError(null);

    try {
      const attempt = await typingExamApi.startAttempt({
        examId: data.exam._id,
        passageId: passage._id,
      });

      if (!attempt.attemptId) {
        throw new Error("The attempt could not be started.");
      }

      // Pass what the test page already knows so it does not refetch.
      navigate(typingRoutes.attempt(attempt.attemptId), {
        state: {
          attempt,
          exam: data.exam,
          specification: data.specification,
          timing: data.timing,
          passage,
        },
      });
    } catch (startFailure) {
      setStartError(
        getErrorMessage(startFailure, "Could not start the exam. Try again."),
      );
      setStarting(false);
    }
  }

  if (loading) return <DetailSkeleton />;

  if (error != null) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <BackLink />
        {isNotFound(error) ? (
          <ErrorState
            title="Exam not found"
            message="This exam is not available or has not been published yet."
          />
        ) : (
          <ErrorState
            message={getErrorMessage(error, "Could not load this exam.")}
            onRetry={reload}
          />
        )}
      </main>
    );
  }

  if (!data) return null;

  const { exam, specification, timing } = data;
  const { quickFacts, typingRules } = specification;
  const mode = formatMode(specification.qualification.mode);
  const hasExtraTime = timing.compensatoryTimeSeconds > 0;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <BackLink />

      <header className="mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">{capitalize(exam.textMetadata.language)}</Badge>
          {mode && <Badge>{mode}</Badge>}
          <Badge>{exam.authority}</Badge>
        </div>
        <h1 className="mt-3 text-2xl font-bold text-gray-900">
          {quickFacts.officialName || exam.name}
        </h1>
        {quickFacts.description && (
          <p className="mt-2 max-w-3xl text-sm text-gray-600">
            {quickFacts.description}
          </p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* ---------------- Specification ---------------- */}
        <div className="space-y-5">
          <Section id="quick-facts" title="Quick facts">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Fact label="Post" value={exam.post} />
              <Fact label="Level" value={quickFacts.examLevel} />
              <Fact label="Nature" value={quickFacts.nature} />
              <Fact
                label="Duration"
                value={formatDuration(timing.durationSeconds)}
              />
              {hasExtraTime && (
                <Fact
                  label="With extra time"
                  value={formatDuration(timing.durationWithCompensatorySeconds)}
                />
              )}
              <Fact
                label="Passage length"
                value={
                  typingRules.passageWordCount != null
                    ? `${typingRules.passageWordCount} words`
                    : null
                }
              />
              <Fact
                label="Keyboard layout"
                value={typingRules.keyboardLayout}
              />
              <Fact label="Font" value={typingRules.fontFamily} />
              <Fact label="Maximum marks" value={quickFacts.maximumMarks} />
              <Fact
                label="Minimum passing marks"
                value={quickFacts.minimumPassingMarks}
              />
            </dl>
          </Section>

          {specification.speedRequirements.length > 0 && (
            <Section id="speed" title="Speed requirement">
              <ul className="space-y-3">
                {specification.speedRequirements.map((item, index) => (
                  <li
                    key={`${item.post}-${item.language}-${index}`}
                    className="rounded-lg bg-gray-50 p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-semibold text-gray-900">
                        {formatSpeed(item.speed)}
                      </span>
                      <Badge
                        tone={
                          item.purpose === "FULL_MARKS_BENCHMARK"
                            ? "amber"
                            : "green"
                        }
                      >
                        {item.purpose === "FULL_MARKS_BENCHMARK"
                          ? "Full-marks benchmark"
                          : "Pass speed"}
                      </Badge>
                    </div>
                    {item.description && (
                      <p className="mt-1 text-sm text-gray-600">
                        {item.description}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <QualificationSection specification={specification} />
          <ScoringSection specification={specification} />
          <ErrorCountingSection specification={specification} />

          {specification.interfaceRules.length > 0 && (
            <Section id="rules" title="Test screen rules">
              <ul className="divide-y divide-gray-100">
                {specification.interfaceRules.map((rule) => (
                  <li
                    key={rule.feature}
                    className="flex items-start justify-between gap-3 py-2"
                  >
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {rule.feature}
                      </p>
                      {rule.description && (
                        <p className="text-sm text-gray-600">
                          {rule.description}
                        </p>
                      )}
                    </div>
                    <Badge
                      tone={
                        RULE_TONE[rule.status as keyof typeof RULE_TONE] ??
                        "neutral"
                      }
                    >
                      {RULE_LABEL[rule.status] ?? rule.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {specification.instructions.length > 0 && (
            <Section id="instructions" title="Instructions">
              <ol className="list-decimal space-y-1.5 pl-5 text-sm text-gray-700">
                {specification.instructions.map((text, index) => (
                  <li key={`${index}-${text}`}>{text}</li>
                ))}
              </ol>
            </Section>
          )}

          {specification.officialSources.length > 0 && (
            <Section id="sources" title="Official sources">
              <ul className="space-y-1.5 text-sm">
                {specification.officialSources.map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      {source.title}
                    </a>
                    {source.type && (
                      <span className="ml-2 text-gray-500">
                        ({source.type})
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </div>

        {/* ---------------- Passages and start ---------------- */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="text-base font-semibold text-gray-900">
              Choose a passage
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {passages.length > 0
                ? `${passages.length} passage${passages.length === 1 ? "" : "s"} available for this exam.`
                : "No passages are available for this exam yet."}
            </p>

            {passages.length > 0 && (
              <fieldset className="mt-4 max-h-96 space-y-2 overflow-y-auto pr-1">
                <legend className="sr-only">Passages</legend>
                {passages.map((passage) => (
                  <PassageOption
                    key={passage._id}
                    passage={passage}
                    words={wordCounts.get(passage._id) ?? 0}
                    selected={passage._id === activePassageId}
                    onSelect={() => setSelectedId(passage._id)}
                  />
                ))}
              </fieldset>
            )}

            {startError && (
              <p role="alert" className="mt-3 text-sm text-red-700">
                {startError}
              </p>
            )}

            <button
              type="button"
              onClick={handleStart}
              disabled={!activePassageId || starting}
              className="mt-4 w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              {starting ? "Starting..." : "Start exam"}
            </button>
            <p className="mt-2 text-center text-xs text-gray-500">
              Timer: {formatDuration(timing.durationSeconds)}
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}

// ======================================================
// Pieces
// ======================================================

function BackLink() {
  return (
    <Link
      to={typingRoutes.examList}
      className="mb-4 inline-block text-sm text-blue-600 hover:underline"
    >
      Back to all exams
    </Link>
  );
}

function PassageOption({
  passage,
  words,
  selected,
  onSelect,
}: {
  passage: TypingPassage;
  words: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const preview =
    passage.text.length > 130
      ? `${passage.text.slice(0, 130)}...`
      : passage.text;

  return (
    <label
      className={`block cursor-pointer rounded-lg border p-3 text-sm ${
        selected
          ? "border-blue-600 bg-blue-50"
          : "border-gray-200 hover:bg-gray-50"
      }`}
    >
      <input
        type="radio"
        name="passage"
        checked={selected}
        onChange={onSelect}
        className="sr-only"
      />
      <span className="flex items-start justify-between gap-2">
        <span className="font-medium text-gray-900">{passage.title}</span>
        <span className="shrink-0 text-xs text-gray-500">{words} words</span>
      </span>
      <span className="mt-1 block text-xs text-gray-600">{preview}</span>
      {passage.guestAccess && (
        <span className="mt-2 inline-block">
          <Badge tone="green">Free to try</Badge>
        </span>
      )}
    </label>
  );
}

function QualificationSection({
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
    <Section id="qualification" title="How to qualify">
      {qualification.description && (
        <p className="mb-3 text-sm text-gray-700">
          {qualification.description}
        </p>
      )}
      <dl className="mb-3 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Fact label="Minimum marks" value={qualification.minimumMarks} />
        <Fact
          label="Minimum correct words"
          value={qualification.minimumCorrectWords}
        />
        <Fact
          label="Maximum errors"
          value={
            qualification.maximumErrorPercentage != null
              ? `${qualification.maximumErrorPercentage}%`
              : null
          }
        />
      </dl>
      <BulletList items={qualification.notes} />
    </Section>
  );
}

function ScoringSection({
  specification,
}: {
  specification: ExamSpecification;
}) {
  const { scoring } = specification;
  if (!scoring.enabled) return null;

  return (
    <Section id="scoring" title="How marks are calculated">
      {scoring.formula && (
        <p className="rounded-lg bg-gray-50 px-3 py-2 font-mono text-sm text-gray-900">
          {scoring.formula}
        </p>
      )}
      {scoring.formulaDescription && (
        <p className="mt-2 text-sm text-gray-700">
          {scoring.formulaDescription}
        </p>
      )}
      {scoring.calculationSteps.length > 0 && (
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-gray-700">
          {scoring.calculationSteps.map((step, index) => (
            <li key={`${index}-${step}`}>{step}</li>
          ))}
        </ol>
      )}
      {scoring.example.explanation && (
        <p className="mt-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-900">
          Example: {scoring.example.explanation}
        </p>
      )}
      <div className="mt-3">
        <BulletList items={scoring.notes} />
      </div>
    </Section>
  );
}

function ErrorCountingSection({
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
    <Section id="errors" title="How mistakes are counted">
      {errorCounting.method && (
        <p className="mb-3 text-sm text-gray-700">{errorCounting.method}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {errorCounting.fullMistakes.length > 0 && (
          <div>
            <h3 className="mb-1 text-sm font-medium text-gray-900">
              Full mistakes
            </h3>
            <BulletList items={errorCounting.fullMistakes} />
          </div>
        )}
        {errorCounting.halfMistakes.length > 0 && (
          <div>
            <h3 className="mb-1 text-sm font-medium text-gray-900">
              Half mistakes
            </h3>
            <BulletList items={errorCounting.halfMistakes} />
          </div>
        )}
      </div>
      {errorCounting.formulaDescription && (
        <p className="mt-3 text-sm text-gray-700">
          {errorCounting.formulaDescription}
        </p>
      )}
      <div className="mt-3">
        <BulletList items={errorCounting.notes} />
      </div>
    </Section>
  );
}

function DetailSkeleton() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <SkeletonBlock className="mb-4 h-4 w-32" />
      <SkeletonBlock className="mb-2 h-8 w-2/3" />
      <SkeletonBlock className="mb-6 h-4 w-1/2" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <SkeletonBlock className="h-40" />
          <SkeletonBlock className="h-32" />
          <SkeletonBlock className="h-48" />
        </div>
        <SkeletonBlock className="h-80" />
      </div>
    </main>
  );
}
