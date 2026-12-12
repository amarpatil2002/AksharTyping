import { useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Layers,
  ListChecks,
  LockKeyhole,
  Play,
  ScrollText,
  Wrench,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { getAccessToken, getApiErrorMessage } from "../../../shared/api/axios";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import type {
  ExamSpecification,
  ExamStartData,
  TypingPassage,
} from "../types/typingExam.types";
import {
  RULE_STATUS,
  formatMode,
  formatSpeed,
  getHeadlineSpeed,
  getMarksLine,
} from "../utils/examSpecification";
import {
  countWords,
  formatDuration,
  formatLanguage,
  formatScope,
} from "../utils/format";

const cleanLabel = (value?: string | null) => (value ?? "").replace(/_/g, " ");

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

const DIFFICULTY_BADGE = {
  EASY: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MEDIUM: "bg-amber-50 text-amber-800 border-amber-200",
  HARD: "bg-rose-50 text-rose-700 border-rose-200",
} as const;

type AccessFilter = "ALL" | "FREE" | "LOCKED";
type DifficultyFilter = "ALL" | "EASY" | "MEDIUM" | "HARD";

// ======================================================
// PAGE
// ======================================================

export function ExamDetailsPage() {
  const { examId = "" } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isAuthenticated = Boolean(getAccessToken());
  const view = searchParams.get("tab") === "passages" ? "passages" : "specs";

  const [startingPassageId, setStartingPassageId] = useState<string | null>(
    null,
  );
  const [startError, setStartError] = useState<string | null>(null);
  const [accessFilter, setAccessFilter] = useState<AccessFilter>("ALL");
  const [difficultyFilter, setDifficultyFilter] =
    useState<DifficultyFilter>("ALL");

  // Specification and passages load together.
  const { data, loading, error, reload } = useAsyncData(
    () => typingExamApi.getExamStartData(examId),
    [examId],
  );

  // Ignore data left over from a previously opened exam.
  const details = data && data.exam._id === examId ? data : null;
  const passages = useMemo(() => details?.passages ?? [], [details]);

  const filteredPassages = useMemo(
    () =>
      passages.filter((p) => {
        const unlocked = isAuthenticated || p.guestAccess === true;
        if (accessFilter === "FREE" && p.guestAccess !== true) return false;
        if (accessFilter === "LOCKED" && unlocked) return false;
        if (difficultyFilter !== "ALL" && p.difficulty !== difficultyFilter)
          return false;
        return true;
      }),
    [passages, accessFilter, difficultyFilter, isAuthenticated],
  );

  const freePassages = passages.filter((p) => p.guestAccess === true).length;

  const goToTab = (tab: "specs" | "passages") =>
    navigate(
      tab === "passages"
        ? `${ROUTES.typingExam(examId)}?tab=passages`
        : ROUTES.typingExam(examId),
    );

  // Start exactly one server-side attempt before opening the workspace.
  const startPassage = async (passage: TypingPassage) => {
    if (!examId || startingPassageId !== null) return;

    if (!isAuthenticated && passage.guestAccess !== true) {
      navigate(ROUTES.login, {
        state: { from: ROUTES.typingTest(examId, passage._id) },
      });
      return;
    }

    setStartingPassageId(passage._id);
    setStartError(null);

    try {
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

  const activeTab = view;

  if (loading || (!details && !error)) {
    return (
      <PageShell activeTab={activeTab} examId={examId}>
        <LoadingState label="Loading exam details..." />
      </PageShell>
    );
  }

  if (error || !details) {
    return (
      <PageShell activeTab={activeTab} examId={examId}>
        <ErrorState
          message={error ?? "This exam could not be loaded."}
          onRetry={reload}
        />
      </PageShell>
    );
  }

  const { exam, specification, timing } = details;
  const meta = exam.textMetadata;
  const layouts = meta.keyboardLayouts?.map(cleanLabel).join(" / ") ?? "";

  return (
    <PageShell
      activeTab={activeTab}
      examId={examId}
      context={{
        authority: exam.authority,
        name: exam.name,
        code: exam.code,
        language: formatLanguage(meta.language),
        layout: layouts || "—",
      }}
    >
      {view === "specs" ? (
        <SpecificationView
          exam={exam}
          specification={specification}
          timing={timing}
          layouts={layouts}
          passageCount={passages.length}
          onViewPassages={() => goToTab("passages")}
        />
      ) : (
        <PassagesView
          examName={exam.name}
          examId={exam._id}
          durationSeconds={timing.durationSeconds}
          passages={passages}
          filtered={filteredPassages}
          freeCount={freePassages}
          isAuthenticated={isAuthenticated}
          startingPassageId={startingPassageId}
          startError={startError}
          accessFilter={accessFilter}
          difficultyFilter={difficultyFilter}
          onAccessFilter={setAccessFilter}
          onDifficultyFilter={setDifficultyFilter}
          onStart={(p) => void startPassage(p)}
          onLogin={() => navigate(ROUTES.login)}
        />
      )}
    </PageShell>
  );
}

export default ExamDetailsPage;

// ======================================================
// VIEW 2 — EXAM SPECIFICATION
// ======================================================

type Detail = ExamStartData;

function SpecificationView({
  exam,
  specification,
  timing,
  layouts,
  passageCount,
  onViewPassages,
}: {
  exam: Detail["exam"];
  specification: ExamSpecification;
  timing: Detail["timing"];
  layouts: string;
  passageCount: number;
  onViewPassages: () => void;
}) {
  const { quickFacts, typingRules, testStructure, scoring, qualification } =
    specification;
  // Published records created before all array defaults were introduced can
  // omit these fields. Normalize them once so the view can render those records.
  const categoryLimits = qualification.categoryLimits ?? [];
  const calculationSteps = scoring.calculationSteps ?? [];
  const scoringNotes = scoring.notes ?? [];
  const qualificationNotes = qualification.notes ?? [];
  const speedRequirements = specification.speedRequirements ?? [];
  const structureSections = testStructure.sections ?? [];
  const skillTests = specification.skillTests ?? [];
  const interfaceRules = specification.interfaceRules ?? [];
  const instructions = specification.instructions ?? [];
  const officialSources = specification.officialSources ?? [];
  const meta = exam.textMetadata;
  const mode = formatMode(qualification.mode);
  const speed = getHeadlineSpeed(specification.speedRequirements);
  const marks = getMarksLine(specification);
  const publishedOn = formatDate(specification.publishedAt);

  const minSpeed =
    qualification.minimumSpeed?.value != null
      ? `${qualification.minimumSpeed.value} ${qualification.minimumSpeed.unit ?? ""}`.trim()
      : null;

  // KPI strip (only cards that have a value are shown).
  const kpis: Array<{ label: string; value: string; sub?: string }> = [
    {
      label: "Duration",
      value: formatDuration(timing.durationSeconds),
      sub: `${timing.durationSeconds} seconds`,
    },
  ];
  if (speed)
    kpis.push({
      label: speed.label,
      value: speed.value,
      sub:
        typingRules.passageWordCount != null
          ? `${typingRules.passageWordCount} words passage`
          : undefined,
    });
  if (marks) kpis.push({ label: "Marks", value: marks });
  if (typingRules.charactersPerWord != null)
    kpis.push({
      label: "Word Unit",
      value: `${typingRules.charactersPerWord} chars`,
      sub: "keystrokes = 1 word",
    });
  if (qualification.minimumCorrectWords != null)
    kpis.push({
      label: "Min Correct Words",
      value: String(qualification.minimumCorrectWords),
      sub: "Qualifying floor",
    });
  if (timing.compensatoryTimeSeconds > 0)
    kpis.push({
      label: "Extra Time",
      value: `+${formatDuration(timing.compensatoryTimeSeconds)}`,
      sub: `Total ${formatDuration(timing.durationWithCompensatorySeconds)}`,
    });

  // Older published specifications may not include the optional scoring
  // example object. Treat it as empty so the rest of the specification stays
  // readable for those records.
  const example = scoring.example ?? {};
  const exampleParts = [
    example.correctWords != null && `${example.correctWords} correct words`,
    example.correctCharacters != null &&
      `${example.correctCharacters} correct characters`,
    example.deductedMarks != null && `${example.deductedMarks} marks deducted`,
    example.calculatedMarks != null && `= ${example.calculatedMarks} marks`,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">{exam.authority}</Badge>
            <Badge tone="slate">
              {formatScope(exam.scope)}
              {exam.state ? ` • ${cleanLabel(exam.state)}` : ""}
            </Badge>
            <Badge tone="emerald" mono>
              Spec v{specification.specVersion} • ACTIVE
            </Badge>
            {mode && <Badge tone="amber">{mode}</Badge>}
            <Badge tone="slate">{exam.examType} test</Badge>
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            {quickFacts.officialName || exam.name}
          </h2>
          <p className="font-mono text-[11px] text-slate-400">
            {exam.code} · {exam.post}
          </p>
          {quickFacts.description && (
            <p className="text-sm text-slate-600 max-w-3xl">
              {quickFacts.description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onViewPassages}
          className="w-full lg:w-auto px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 transition-all shrink-0"
        >
          <span>View Exam Passages ({passageCount})</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {k.label}
            </span>
            <p className="text-xl font-extrabold text-slate-900 mt-1">
              {k.value}
            </p>
            {k.sub && <p className="text-xs text-slate-500 mt-0.5">{k.sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ---------- Left (2 cols) ---------- */}
        <div className="lg:col-span-2 space-y-6">
          {/* Scoring & Qualification */}
          <Panel
            title="Scoring & Qualification Formula"
            icon={<Calculator className="w-4 h-4" />}
            right={mode ? <Badge tone="amber">Mode: {mode}</Badge> : null}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {scoring.enabled && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Scoring Formula
                  </span>
                  <p className="font-mono text-sm font-bold text-blue-600 mt-1">
                    {scoring.formula || "—"}
                  </p>
                  {scoring.formulaDescription && (
                    <p className="text-xs text-slate-600 mt-1.5">
                      {scoring.formulaDescription}
                    </p>
                  )}
                </div>
              )}
              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  Qualification Rule
                </span>
                <p className="font-mono text-sm font-bold text-emerald-900 mt-1">
                  {qualification.formula || "—"}
                </p>
                {qualification.description && (
                  <p className="text-xs text-emerald-800 mt-1.5">
                    {qualification.description}
                  </p>
                )}
              </div>
            </div>

            {/* Thresholds */}
            <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
              <Fact label="Minimum Speed" value={minSpeed} />
              <Fact label="Minimum Marks" value={qualification.minimumMarks} />
              <Fact
                label="Minimum Correct Words"
                value={qualification.minimumCorrectWords}
              />
              <Fact
                label="Minimum Accuracy"
                value={
                  qualification.minimumAccuracyPercentage != null
                    ? `${qualification.minimumAccuracyPercentage}%`
                    : null
                }
              />
              <Fact
                label="Maximum Errors"
                value={
                  qualification.maximumErrorPercentage != null
                    ? `${qualification.maximumErrorPercentage}%`
                    : null
                }
              />
              <Fact label="Maximum Marks" value={scoring.maximumMarks} />
              <Fact label="Passing Marks" value={scoring.minimumPassingMarks} />
              <Fact
                label="Marks / Correct Word"
                value={scoring.marksPerCorrectWord}
              />
              <Fact
                label="Marks / Correct Character"
                value={scoring.marksPerCorrectCharacter}
              />
              <Fact
                label="Rounding"
                value={
                  scoring.enabled && scoring.roundingMethod !== "NONE"
                    ? `${scoring.roundingMethod} (${scoring.decimalPlaces} dp)`
                    : null
                }
              />
            </dl>

            {categoryLimits.length > 0 && (
              <div className="mt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Category Limits
                </h4>
                <ul className="space-y-1.5">
                  {categoryLimits.map((limit) => (
                    <li
                      key={limit.category}
                      className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs text-slate-600"
                    >
                      <span className="font-extrabold text-slate-900">
                        {limit.category === "OPEN"
                          ? "Open (General)"
                          : limit.category === "RESERVED"
                            ? "Reserved"
                            : limit.category}
                      </span>
                      {limit.minimumMarks != null && (
                        <> · Minimum marks {limit.minimumMarks}</>
                      )}
                      {limit.maximumErrorPercentage != null && (
                        <> · Max errors {limit.maximumErrorPercentage}%</>
                      )}
                      {limit.description && (
                        <p className="mt-0.5 text-slate-500">
                          {limit.description}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(calculationSteps.length > 0 ||
              example.explanation ||
              exampleParts.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                    Step-by-Step Evaluation
                  </h4>
                  <ol className="space-y-2 text-xs text-slate-700 list-decimal list-inside">
                    {calculationSteps.map((step, i) => (
                      <li key={`${i}-${step}`} className="leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
                {(example.explanation || exampleParts.length > 0) && (
                  <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-100 space-y-1.5 self-start">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-blue-900">
                        Worked Example
                      </span>
                      <span className="text-[11px] font-mono text-blue-600 bg-white px-2 py-0.5 rounded border border-blue-100">
                        Sample Audit
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed pt-1">
                      {example.explanation || exampleParts.join(" ")}
                    </p>
                  </div>
                )}
              </div>
            )}

            <NoteList items={[...scoringNotes, ...qualificationNotes]} />
          </Panel>

          {/* Speed requirements */}
          {speedRequirements.length > 0 && (
            <Panel
              title="Speed Requirements"
              icon={<span className="font-mono text-sm">⚡</span>}
            >
              <ul className="space-y-2">
                {speedRequirements.map((item, index) => (
                  <li
                    key={`${item.post}-${item.language}-${index}`}
                    className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-black text-slate-900">
                        {formatSpeed(item.speed)}
                      </span>
                      <Badge
                        tone={
                          item.purpose === "FULL_MARKS_BENCHMARK"
                            ? "amber"
                            : "emerald"
                        }
                      >
                        {item.purpose === "FULL_MARKS_BENCHMARK"
                          ? "Full-marks benchmark"
                          : "Pass speed"}
                      </Badge>
                      {item.testType && (
                        <Badge tone="blue">{item.testType}</Badge>
                      )}
                      {item.language && (
                        <Badge tone="slate">
                          {formatLanguage(item.language)}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-slate-500">
                      {[
                        item.post,
                        item.durationSeconds != null
                          ? formatDuration(item.durationSeconds)
                          : null,
                        item.passage?.value != null
                          ? `${item.passage.value} ${item.passage.unit ?? ""}`.trim()
                          : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {item.description && (
                      <p className="mt-1 text-xs text-slate-500">
                        {item.description}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {/* Test structure */}
          {(testStructure.description || structureSections.length > 0) && (
            <Panel title="Test Structure" icon={<Layers className="w-4 h-4" />}>
              {testStructure.description && (
                <p className="mb-3 text-xs text-slate-600">
                  {testStructure.description}
                </p>
              )}
              <ul className="space-y-2">
                {[...structureSections]
                  .sort((a, b) => a.sequence - b.sequence)
                  .map((section) => (
                    <li
                      key={`${section.sequence}-${section.name}`}
                      className="rounded-xl bg-slate-50 border border-slate-200/70 p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-blue-600 text-[10px] font-black text-white">
                          {section.sequence}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900">
                          {section.name}
                        </span>
                        <Badge tone="blue">{section.type}</Badge>
                        {section.durationSeconds != null && (
                          <Badge tone="slate">
                            {formatDuration(section.durationSeconds)}
                          </Badge>
                        )}
                        {section.maximumMarks != null && (
                          <Badge tone="emerald">
                            {section.maximumMarks} marks
                          </Badge>
                        )}
                      </div>
                      {section.description && (
                        <p className="mt-1.5 text-xs text-slate-500">
                          {section.description}
                        </p>
                      )}
                    </li>
                  ))}
              </ul>
            </Panel>
          )}

          {/* Error counting */}
          <ErrorCountingPanel specification={specification} />

          {/* Additional skill tests */}
          {skillTests.length > 0 && (
            <Panel
              title="Additional Skill Tests"
              icon={<Wrench className="w-4 h-4" />}
            >
              <ul className="space-y-2">
                {skillTests.map((test) => (
                  <li
                    key={test.name}
                    className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900">
                        {test.name}
                      </span>
                      {test.type && <Badge tone="blue">{test.type}</Badge>}
                      {test.durationSeconds != null && (
                        <Badge tone="slate">
                          {formatDuration(test.durationSeconds)}
                        </Badge>
                      )}
                      {test.maximumMarks != null && (
                        <Badge tone="emerald">{test.maximumMarks} marks</Badge>
                      )}
                    </div>
                    {test.description && (
                      <p className="mt-1 text-slate-500">{test.description}</p>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        {/* ---------- Right column ---------- */}
        <div className="space-y-6">
          {/* Interface rules */}
          {interfaceRules.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h3 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3">
                Exam Terminal Constraints
              </h3>
              <div className="space-y-3">
                {interfaceRules.map((rule) => {
                  const status =
                    RULE_STATUS[rule.status] ?? RULE_STATUS.OPTIONAL;
                  const allowed =
                    rule.status === "ALLOWED" || rule.status === "REQUIRED";
                  return (
                    <div
                      key={rule.feature}
                      className={`p-3.5 rounded-xl border ${
                        allowed
                          ? "border-emerald-200 bg-emerald-50/40"
                          : rule.status === "NOT_ALLOWED"
                            ? "border-rose-200 bg-rose-50/40"
                            : "border-slate-200 bg-slate-50/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-900">
                          {rule.feature}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </div>
                      {rule.description && (
                        <p className="text-xs text-slate-600 mt-1">
                          {rule.description}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Script & keyboard metadata */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
            <h3 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3">
              Script & Keyboard Metadata
            </h3>
            <div className="space-y-0 text-xs">
              <MetaRow
                label="Language / Script"
                value={`${formatLanguage(meta.language)} (${meta.script})`}
              />
              <MetaRow label="Keyboard Layouts" value={layouts} mono accent />
              {typingRules.keyboardLayout && (
                <MetaRow
                  label="Layout (spec)"
                  value={typingRules.keyboardLayout}
                />
              )}
              <MetaRow
                label="Input Method"
                value={cleanLabel(meta.inputMethod)}
                mono
              />
              <MetaRow
                label="Unicode Norm"
                value={meta.unicodeNormalization}
                mono
              />
              <MetaRow
                label="Legacy Font"
                value={meta.font || "Unicode System Font"}
                mono
              />
              {typingRules.fontFamily && (
                <MetaRow
                  label="Test Font"
                  value={typingRules.fontFamily}
                  mono
                />
              )}
              <MetaRow label="Exam Level" value={quickFacts.examLevel} />
              <MetaRow label="Nature" value={quickFacts.nature} />
              <MetaRow label="Published" value={publishedOn} />
            </div>
          </div>

          {/* Instructions + official sources */}
          {(instructions.length > 0 || officialSources.length > 0) && (
            <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-sm space-y-3">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-blue-300 flex items-center gap-2">
                <ListChecks className="w-4 h-4" />
                Official Exam Instructions
              </h3>
              {instructions.length > 0 && (
                <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  {instructions.map((text, index) => (
                    <li
                      key={`${index}-${text}`}
                      className="flex items-start gap-2"
                    >
                      <span className="text-blue-400 font-bold">›</span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              )}
              {officialSources.length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <ScrollText className="w-3 h-3" /> Official Sources
                  </span>
                  {officialSources.map((source) => {
                    const published = formatDate(source.publishedAt);
                    return (
                      <div key={source.url} className="text-xs">
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-blue-300 hover:text-white inline-flex items-center gap-1.5"
                        >
                          ↗ {source.title}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        {(source.type || published) && (
                          <p className="text-slate-500">
                            {[
                              source.type,
                              published && `published ${published}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                        {source.description && (
                          <p className="text-slate-400">{source.description}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ErrorCountingPanel({
  specification,
}: {
  specification: ExamSpecification;
}) {
  const { errorCounting, typingRules } = specification;
  const fullMistakes = errorCounting.fullMistakes ?? [];
  const halfMistakes = errorCounting.halfMistakes ?? [];
  const notes = errorCounting.notes ?? [];
  const hasContent =
    !!errorCounting.method ||
    !!errorCounting.formula ||
    !!errorCounting.formulaDescription ||
    fullMistakes.length > 0 ||
    halfMistakes.length > 0 ||
    notes.length > 0;

  if (!hasContent) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
      <h3 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
        <ClipboardList className="w-4 h-4 text-blue-600" />
        Error Counting & Keystroke Tokenization Rules
      </h3>

      {errorCounting.method && (
        <p className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-200/70">
          {errorCounting.method}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-rose-100 bg-rose-50/40">
          <span className="text-xs font-bold text-rose-800 uppercase tracking-wider">
            Full Mistakes
          </span>
          <ul className="mt-2 space-y-1 text-xs text-rose-900">
            {(fullMistakes.length
              ? fullMistakes
              : ["Wrong word earns 0 marks"]
            ).map((m, i) => (
              <li key={`${i}-${m}`}>• {m}</li>
            ))}
          </ul>
        </div>
        <div className="p-4 rounded-xl border border-amber-100 bg-amber-50/40">
          <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">
            Half Mistakes / Minor Errors
          </span>
          <ul className="mt-2 space-y-1 text-xs text-amber-900">
            {(halfMistakes.length ? halfMistakes : ["None"]).map((m, i) => (
              <li key={`${i}-${m}`}>• {m}</li>
            ))}
          </ul>
        </div>
      </div>

      {errorCounting.formula && (
        <p className="rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 font-mono text-xs font-semibold text-slate-900">
          {errorCounting.formula}
        </p>
      )}
      {errorCounting.formulaDescription && (
        <p className="text-xs text-slate-600">
          {errorCounting.formulaDescription}
        </p>
      )}

      <div className="pt-1">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-2">
          Engine Keystroke Rules
        </span>
        <div className="flex flex-wrap gap-2">
          {typingRules.charactersPerWord != null && (
            <Pill>{typingRules.charactersPerWord} keystrokes = 1 word</Pill>
          )}
          {typingRules.passageWordCount != null && (
            <Pill>Passage: {typingRules.passageWordCount} words</Pill>
          )}
          <Pill>Decimals: {errorCounting.decimalPlaces}</Pill>
        </div>
      </div>

      <NoteList items={notes} />
    </div>
  );
}

// ======================================================
// VIEW 3 — PRACTICE PASSAGES
// ======================================================

function PassagesView({
  examName,
  examId,
  durationSeconds,
  passages,
  filtered,
  freeCount,
  isAuthenticated,
  startingPassageId,
  startError,
  accessFilter,
  difficultyFilter,
  onAccessFilter,
  onDifficultyFilter,
  onStart,
  onLogin,
}: {
  examName: string;
  examId: string;
  durationSeconds: number;
  passages: TypingPassage[];
  filtered: TypingPassage[];
  freeCount: number;
  isAuthenticated: boolean;
  startingPassageId: string | null;
  startError: string | null;
  accessFilter: AccessFilter;
  difficultyFilter: DifficultyFilter;
  onAccessFilter: (v: AccessFilter) => void;
  onDifficultyFilter: (v: DifficultyFilter) => void;
  onStart: (p: TypingPassage) => void;
  onLogin: () => void;
}) {
  return (
    <div className="space-y-6">
      {!isAuthenticated ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
              <LockKeyhole className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-amber-950">
                You are browsing in Guest Mode
              </h3>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                {freeCount} passage{freeCount === 1 ? "" : "s"} marked{" "}
                <span className="font-bold">Free Guest Access</span>{" "}
                {freeCount === 1 ? "is" : "are"} unlocked immediately. Premium
                exam-set passages require Candidate Login to unlock.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onLogin}
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm whitespace-nowrap transition-all"
          >
            Login to Unlock All Passages
          </button>
        </div>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-emerald-950">
                Candidate Authenticated — Full Passage Bank Unlocked
              </h3>
              <p className="text-xs text-emerald-800">
                All EASY, MEDIUM, and HARD exam passages are unlocked for
                practice.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white">
            100% Unlocked
          </span>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            {examName} — Practice Passages
          </h2>
          <p className="text-xs text-slate-500">
            {passages.length} passage{passages.length === 1 ? "" : "s"}{" "}
            available · {formatDuration(durationSeconds)} test · Exam ID:{" "}
            <span className="font-mono">{examId.slice(-8)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={accessFilter}
            onChange={(e) => onAccessFilter(e.target.value as AccessFilter)}
            className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Access: All Passages</option>
            <option value="FREE">Free Guest Access Only</option>
            <option value="LOCKED">Member Locked Only</option>
          </select>
          <select
            value={difficultyFilter}
            onChange={(e) =>
              onDifficultyFilter(e.target.value as DifficultyFilter)
            }
            className="px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Difficulty: All</option>
            <option value="EASY">EASY</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="HARD">HARD</option>
          </select>
        </div>
      </div>

      {startError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>{startError}</p>
        </div>
      )}

      {passages.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500 text-sm">
          No passages are available for this exam yet.
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
          No passages match the selected access or difficulty filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((passage) => (
            <PassageCard
              key={passage._id}
              passage={passage}
              locked={!isAuthenticated && passage.guestAccess !== true}
              starting={startingPassageId === passage._id}
              disabled={startingPassageId !== null}
              onStart={() => onStart(passage)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PassageCard({
  passage,
  locked,
  starting,
  disabled,
  onStart,
}: {
  passage: TypingPassage;
  locked: boolean;
  starting: boolean;
  disabled: boolean;
  onStart: () => void;
}) {
  const words = passage.wordCount ?? countWords(passage.text);
  const minutes =
    passage.estimatedDuration && passage.estimatedDuration > 0
      ? Math.round(passage.estimatedDuration / 60)
      : null;
  const diffBadge = passage.difficulty
    ? DIFFICULTY_BADGE[passage.difficulty]
    : "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <div
      className={`relative rounded-2xl border p-5 shadow-sm transition-all flex flex-col justify-between gap-4 overflow-hidden ${
        locked
          ? "border-slate-200/90 bg-slate-50/60"
          : "bg-white border-slate-200 hover:border-blue-400"
      }`}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          {passage.difficulty ? (
            <span
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold border ${diffBadge}`}
            >
              {passage.difficulty}
            </span>
          ) : (
            <span />
          )}
          {locked ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
              <LockKeyhole className="w-3 h-3" /> Login Required
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3 h-3" />
              {passage.guestAccess ? "Free Guest Access" : "Member Unlocked"}
            </span>
          )}
        </div>

        <div>
          <h3 className="text-base font-extrabold text-slate-900 line-clamp-1">
            {passage.title}
          </h3>
          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
            ID: {passage._id.slice(-8)}
            {passage.source ? ` • ${passage.source}` : ""}
            {passage.language ? ` • ${formatLanguage(passage.language)}` : ""}
          </p>
        </div>

        <div
          className={`relative p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600 leading-relaxed line-clamp-3 ${
            locked ? "select-none" : ""
          }`}
        >
          <span className={locked ? "blur-[2.5px] opacity-70" : ""}>
            {passage.text}
          </span>
          {locked && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/40 backdrop-blur-[1px]">
              <span className="px-2.5 py-1 rounded-lg bg-slate-900/85 text-white text-[11px] font-bold shadow-sm flex items-center gap-1.5">
                <LockKeyhole className="w-3 h-3 text-amber-400" />
                Locked — login required
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3 pt-2 border-t border-slate-100">
        <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
          <span>{words} Words</span>
          {passage.keystrokeCount != null || passage.characterCount != null ? (
            <>
              <span>•</span>
              <span>
                {passage.keystrokeCount ?? passage.characterCount} Keystrokes
              </span>
            </>
          ) : null}
          {minutes != null && (
            <>
              <span>•</span>
              <span>{minutes} Mins</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onStart}
          disabled={disabled}
          className={`w-full py-2.5 px-4 rounded-xl text-white text-xs font-extrabold shadow-sm transition-all flex items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-60 ${
            locked
              ? "bg-slate-900 hover:bg-slate-800"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          {locked ? (
            <>
              <LockKeyhole className="w-3.5 h-3.5 text-amber-400" />
              <span>Unlock with Candidate Login</span>
            </>
          ) : (
            <>
              <span>{starting ? "Starting..." : "Start Typing Test"}</span>
              {starting ? (
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ======================================================
// SMALL UI PIECES
// ======================================================

const BADGE_TONES = {
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  slate: "bg-slate-100 text-slate-700 border-transparent",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
} as const;

function Badge({
  children,
  tone = "slate",
  mono = false,
}: {
  children: ReactNode;
  tone?: keyof typeof BADGE_TONES;
  mono?: boolean;
}) {
  return (
    <span
      className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
        BADGE_TONES[tone]
      } ${mono ? "font-mono font-semibold" : ""}`}
    >
      {children}
    </span>
  );
}

function Pill({ children }: { children: ReactNode }) {
  return (
    <span className="px-2.5 py-1 rounded-lg text-xs font-mono font-medium bg-slate-100 text-slate-700 border border-slate-200">
      {children}
    </span>
  );
}

function Panel({
  title,
  icon,
  right,
  children,
}: {
  title: string;
  icon: ReactNode;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
            {icon}
          </span>
          {title}
        </h3>
        {right}
      </div>
      {children}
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

function MetaRow({
  label,
  value,
  mono = false,
  accent = false,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  accent?: boolean;
}) {
  if (!value) return null;
  return (
    <div className="flex justify-between gap-3 py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-slate-500 shrink-0">{label}</span>
      <span
        className={`text-right ${mono ? "font-mono" : ""} ${
          accent ? "font-bold text-blue-700" : "font-semibold"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function NoteList({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600">
      {items.map((item, index) => (
        <li key={`${index}-${item}`}>{item}</li>
      ))}
    </ul>
  );
}

// ======================================================
// PAGE SHELL — no header (the app navbar is already above)
// Keeps only the HTML design's dark exam banner and step tabs.
// ======================================================

function PageShell({
  activeTab,
  examId,
  context,
  children,
}: {
  activeTab: "specs" | "passages";
  examId: string;
  context?: {
    authority: string;
    name: string;
    code: string;
    language: string;
    layout: string;
  } | null;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAccessToken());

  return (
    <div className="min-h-full flex flex-col antialiased bg-slate-50 text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      {context && (
        <div className="bg-slate-900 text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-400/30">
                {context.authority}
              </span>
              <span className="text-sm font-bold text-white truncate max-w-md">
                {context.name}
              </span>
              <span className="hidden lg:inline-block font-mono text-[11px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                {context.code}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 capitalize">
                {context.language}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono">
                {context.layout}
              </span>
              <button
                type="button"
                onClick={() => navigate(ROUTES.typingExams)}
                className="ml-2 text-blue-300 hover:text-white font-semibold underline underline-offset-2"
              >
                Switch Exam
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {children}
      </main>
    </div>
  );
}
