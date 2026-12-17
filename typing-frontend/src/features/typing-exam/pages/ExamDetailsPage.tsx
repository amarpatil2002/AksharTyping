import { useMemo, useState, type ReactNode } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowRight,
  Calculator,
  ClipboardList,
  ExternalLink,
  Keyboard,
  Layers,
  ListChecks,
  ScrollText,
  Wrench,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { ContentTransition } from "../../../components/routing/PageTransition";
import { getAccessToken, getApiErrorMessage } from "../../../shared/api/axios";
import {
  findLanguage,
  MODE_INFO,
  type LanguageInfo,
} from "../../typing-practice/data/languages";
import { practiceUrl } from "../../typing-practice/utils/urls";
import { ErrorState } from "../components/AsyncState";
import { CustomPassageModal } from "../components/CustomPassageModal";
import { notify } from "../../../utils/notify";
import { useAuthRedirect } from "../../../components/routing/useAuthRedirect";
import { PassagesView } from "../components/PassagesView";
import { TypingPortalLayout } from "../components/TypingPortalLayout";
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
import { formatDuration, formatLanguage, formatScope } from "../utils/format";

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

// ======================================================
// PAGE
// ======================================================

export function ExamDetailsPage() {
  const { examId = "" } = useParams();
  const navigate = useNavigate();
  const { toLogin } = useAuthRedirect();
  const [searchParams] = useSearchParams();
  const isAuthenticated = Boolean(getAccessToken());
  const view = searchParams.get("tab") === "passages" ? "passages" : "specs";

  const [startingPassageId, setStartingPassageId] = useState<string | null>(
    null,
  );
  const [deletingPassageId, setDeletingPassageId] = useState<string | null>(
    null,
  );
  const [startError, setStartError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Specification and official passages load together (cached).
  const { data, loading, error, reload } = useAsyncData(
    () => typingExamApi.getExamStartData(examId),
    [examId],
    { cacheKey: `exam-start:${examId}` },
  );

  // The user's own passages are never cached, so a new one shows up on return.
  // Guests skip the request. A failure here must not break the page.
  const { data: customData, loading: customLoading } = useAsyncData(
    () =>
      isAuthenticated
        ? typingExamApi
            .getCustomPassages({ examId, limit: 50 })
            .then((result) => result.items)
            .catch(() => [] as TypingPassage[])
        : Promise.resolve([] as TypingPassage[]),
    [examId, isAuthenticated],
  );

  // Local copy after create / delete, so the list updates without a refetch.
  const [customOverride, setCustomOverride] = useState<{
    examId: string;
    items: TypingPassage[];
  } | null>(null);

  // Ignore data left over from a previously opened exam.
  const details = data && data.exam._id === examId ? data : null;

  const systemPassages = useMemo(
    () => (details?.passages ?? []).filter((p) => p.source !== "USER"),
    [details],
  );

  const customPassages = useMemo(
    () =>
      customOverride?.examId === examId
        ? customOverride.items
        : (customData ?? []),
    [customOverride, customData, examId],
  );

  const goToTab = (tab: "specs" | "passages") =>
    navigate(
      tab === "passages"
        ? `${ROUTES.typingExam(examId)}?tab=passages`
        : ROUTES.typingExam(examId),
    );

  // Start exactly one server-side attempt before opening the workspace.
  const startPassage = async (passage: TypingPassage) => {
    if (!examId || startingPassageId !== null) return;

    // A freshly created passage may only carry `id`.
    const passageId = passage._id || (passage as { id?: string }).id || "";
    if (!passageId) {
      setStartError("This passage has no ID, so the test cannot start.");
      return;
    }

    // Custom passages belong to a logged-in user, so only system ones can be locked.
    if (
      !isAuthenticated &&
      passage.source !== "USER" &&
      passage.guestAccess !== true
    ) {
      toLogin(`${ROUTES.typingExam(examId)}?tab=passages`);
      return;
    }

    setStartingPassageId(passageId);
    setStartError(null);

    try {
      // Same start call for system and custom passages.
      const result = await typingExamApi.startAttempt({
        examId,
        passageId,
      });

      if (!result?.attemptId) {
        throw new Error("The server did not return an attempt ID.");
      }

      sessionStorage.setItem(
        `typing-attempt:${examId}:${passageId}`,
        result.attemptId,
      );

      navigate(ROUTES.typingTest(examId, passageId), {
        state: {
          attemptId: result.attemptId,
          durationSeconds: result.durationSeconds,
          startedAt: result.startedAt,
          categoryGroup: result.categoryGroup,
          // The workspace uses this for custom passages.
          passage: { ...passage, _id: passageId },
        },
      });
    } catch (failure) {
      setStartError(getApiErrorMessage(failure));
    } finally {
      setStartingPassageId(null);
    }
  };

  // "+ Add Custom Passage": opens the modal, or sends a guest to login.
  const openCreate = () => {
    if (!isAuthenticated) {
      toLogin(`${ROUTES.typingExam(examId)}?tab=passages`);
      return;
    }
    setStartError(null);
    setModalOpen(true);
  };

  const handleCreated = (created: TypingPassage, startNow: boolean) => {
    const id = created._id || (created as { id?: string }).id || "";
    const passage: TypingPassage = { ...created, _id: id, source: "USER" };

    // New passage goes to index 0 of the custom group.
    setCustomOverride({
      examId,
      items: [passage, ...customPassages.filter((p) => p._id !== id)],
    });
    setModalOpen(false);

    // "Save & Start Test": call the start API for the new passage.
    if (startNow) void startPassage(passage);
  };

  const handleDelete = async (passage: TypingPassage) => {
    if (deletingPassageId !== null) return;
    if (!window.confirm(`Delete custom passage "${passage.title}"?`)) return;

    setDeletingPassageId(passage._id);
    setStartError(null);
    try {
      await typingExamApi.deleteCustomPassage(passage._id);
      setCustomOverride({
        examId,
        items: customPassages.filter((p) => p._id !== passage._id),
      });
      notify.success("Custom passage deleted.");
    } catch (failure) {
      notify.error(failure);
    } finally {
      setDeletingPassageId(null);
    }
  };

  const activeTab = view;

  // Custom passages are optional while viewing specifications. Waiting for
  // their uncached request here replaced the whole page with the skeleton on
  // every visit, even when the exam data was already available.
  if (loading || (!details && !error)) {
    return (
      <TypingPortalLayout activeTab={activeTab} examId={examId}>
        <DetailsSkeleton />
      </TypingPortalLayout>
    );
  }

  if (error || !details) {
    return (
      <TypingPortalLayout activeTab={activeTab} examId={examId}>
        <ErrorState
          message={error ?? "This exam could not be loaded."}
          onRetry={reload}
        />
      </TypingPortalLayout>
    );
  }

  const { exam, specification, timing } = details;
  const meta = exam.textMetadata;
  const layouts = meta.keyboardLayouts?.map(cleanLabel).join(" / ") ?? "";
  const passageCount = customPassages.length + systemPassages.length;
  // Free practice in the same language as this exam (frontend-only feature).
  const practiceLanguage = findLanguage(meta.language);

  return (
    <TypingPortalLayout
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
      <ContentTransition transitionKey={view}>
        {view === "specs" ? (
          <SpecificationView
            exam={exam}
            specification={specification}
            timing={timing}
            layouts={layouts}
            passageCount={passageCount}
            practiceLanguage={practiceLanguage}
            onViewPassages={() => goToTab("passages")}
          />
        ) : (
          <PassagesView
            examName={exam.name}
            examId={exam._id}
            durationSeconds={timing.durationSeconds}
            customPassages={customPassages}
            customLoading={
              isAuthenticated && customLoading && customOverride === null
            }
            systemPassages={systemPassages}
            isAuthenticated={isAuthenticated}
            startingPassageId={startingPassageId}
            deletingPassageId={deletingPassageId}
            startError={startError}
            onStart={(p) => void startPassage(p)}
            onDelete={(p) => void handleDelete(p)}
            onAddCustom={openCreate}
          />
        )}
      </ContentTransition>

      {/* Create modal. Language, script and targets come from the exam. */}
      <CustomPassageModal
        open={modalOpen}
        examId={exam._id}
        examName={exam.name}
        language={meta.language}
        scriptLabel={meta.script}
        normalization={meta.unicodeNormalization ?? "NFC"}
        targetWords={specification.typingRules.passageWordCount ?? 200}
        targetSpeed={specification.qualification.minimumSpeed?.value ?? 30}
        charactersPerWord={specification.typingRules.charactersPerWord ?? 5}
        onClose={() => setModalOpen(false)}
        onCreated={handleCreated}
      />
    </TypingPortalLayout>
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
  practiceLanguage,
  onViewPassages,
}: {
  exam: Detail["exam"];
  specification: ExamSpecification;
  timing: Detail["timing"];
  layouts: string;
  passageCount: number;
  practiceLanguage?: LanguageInfo;
  onViewPassages: () => void;
}) {
  const { quickFacts, typingRules, testStructure, scoring, qualification } =
    specification;
  const meta = exam.textMetadata;
  const mode = formatMode(qualification.mode);
  const speed = getHeadlineSpeed(specification.speedRequirements ?? []);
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
            <Badge tone="indigo">{exam.authority}</Badge>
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
          <p className="font-mono text-xs text-slate-400">
            {exam.code} · {exam.post}
          </p>
          {quickFacts.description && (
            <p className="text-sm text-slate-600 max-w-3xl">
              {quickFacts.description}
            </p>
          )}
        </div>
        <div className="flex w-full shrink-0 flex-col gap-2 lg:w-auto">
          <button
            type="button"
            onClick={onViewPassages}
            className="w-full lg:w-auto px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-md shadow-indigo-500/20 flex items-center justify-center gap-2 transition-all"
          >
            <span>View Exam Passages ({passageCount})</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          {/* Free practice link: same language, no login, nothing sent to the server. */}
          {practiceLanguage && (
            <Link
              to={practiceUrl(practiceLanguage.key, "words", {
                duration: MODE_INFO.words.defaultDuration,
                layout: practiceLanguage.layouts[0].id,
              })}
              className="w-full lg:w-auto px-5 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50/60 hover:bg-indigo-50 text-indigo-700 font-bold text-xs flex items-center justify-center gap-2 transition-all"
            >
              <Keyboard className="w-4 h-4" />
              <span>Free {practiceLanguage.label} practice</span>
            </Link>
          )}
        </div>
      </div>

      {/* KPI grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm"
          >
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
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
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Scoring Formula
                  </span>
                  <p className="font-mono text-sm font-bold text-indigo-700 mt-1">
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
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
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

            {(qualification.categoryLimits ?? []).length > 0 && (
              <div className="mt-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Category Limits
                </h4>
                <ul className="space-y-1.5">
                  {(qualification.categoryLimits ?? []).map((limit) => (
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

            {((scoring.calculationSteps ?? []).length > 0 ||
              example.explanation ||
              exampleParts.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                    Step-by-Step Evaluation
                  </h4>
                  <ol className="space-y-2 text-xs text-slate-700 list-decimal list-inside">
                    {(scoring.calculationSteps ?? []).map((step, i) => (
                      <li key={`${i}-${step}`} className="leading-relaxed">
                        {step}
                      </li>
                    ))}
                  </ol>
                </div>
                {(example.explanation || exampleParts.length > 0) && (
                  <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-100 space-y-1.5 self-start">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-900">
                        Worked Example
                      </span>
                      <span className="text-xs font-mono text-indigo-600 bg-white px-2 py-0.5 rounded border border-indigo-100">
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

            <NoteList
              items={[...(scoring.notes ?? []), ...(qualification.notes ?? [])]}
            />
          </Panel>

          {/* Speed requirements */}
          {(specification.speedRequirements ?? []).length > 0 && (
            <Panel
              title="Speed Requirements"
              icon={<span className="font-mono text-sm">⚡</span>}
            >
              <ul className="space-y-2">
                {(specification.speedRequirements ?? []).map((item, index) => (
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
                        <Badge tone="indigo">{item.testType}</Badge>
                      )}
                      {item.language && (
                        <Badge tone="slate">
                          {formatLanguage(item.language)}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-500">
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
          {(testStructure.description ||
            (testStructure.sections ?? []).length > 0) && (
            <Panel title="Test Structure" icon={<Layers className="w-4 h-4" />}>
              {testStructure.description && (
                <p className="mb-3 text-xs text-slate-600">
                  {testStructure.description}
                </p>
              )}
              <ul className="space-y-2">
                {[...(testStructure.sections ?? [])]
                  .sort((a, b) => a.sequence - b.sequence)
                  .map((section) => (
                    <li
                      key={`${section.sequence}-${section.name}`}
                      className="rounded-xl bg-slate-50 border border-slate-200/70 p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-indigo-600 text-xs font-black text-white">
                          {section.sequence}
                        </span>
                        <span className="text-xs font-extrabold text-slate-900">
                          {section.name}
                        </span>
                        <Badge tone="indigo">{section.type}</Badge>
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
          {(specification.skillTests ?? []).length > 0 && (
            <Panel
              title="Additional Skill Tests"
              icon={<Wrench className="w-4 h-4" />}
            >
              <ul className="space-y-2">
                {(specification.skillTests ?? []).map((test) => (
                  <li
                    key={test.name}
                    className="rounded-xl bg-slate-50 border border-slate-200/70 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-slate-900">
                        {test.name}
                      </span>
                      {test.type && <Badge tone="indigo">{test.type}</Badge>}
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
          {(specification.interfaceRules ?? []).length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h3 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3">
                Exam Terminal Constraints
              </h3>
              <div className="space-y-3">
                {(specification.interfaceRules ?? []).map((rule) => {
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
                          className={`px-2 py-0.5 rounded text-xs font-extrabold ${status.className}`}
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
          {((specification.instructions ?? []).length > 0 ||
            (specification.officialSources ?? []).length > 0) && (
            <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-sm space-y-3">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-indigo-300 flex items-center gap-2">
                <ListChecks className="w-4 h-4" />
                Official Exam Instructions
              </h3>
              {(specification.instructions ?? []).length > 0 && (
                <ul className="space-y-2.5 text-xs text-slate-300 leading-relaxed">
                  {(specification.instructions ?? []).map((text, index) => (
                    <li
                      key={`${index}-${text}`}
                      className="flex items-start gap-2"
                    >
                      <span className="text-indigo-400 font-bold">›</span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              )}
              {(specification.officialSources ?? []).length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <ScrollText className="w-3 h-3" /> Official Sources
                  </span>
                  {(specification.officialSources ?? []).map((source) => {
                    const published = formatDate(source.publishedAt);
                    return (
                      <div key={source.url} className="text-xs">
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-indigo-300 hover:text-white inline-flex items-center gap-1.5"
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
  const hasContent =
    !!errorCounting.method ||
    !!errorCounting.formula ||
    !!errorCounting.formulaDescription ||
    (errorCounting.fullMistakes ?? []).length > 0 ||
    (errorCounting.halfMistakes ?? []).length > 0 ||
    (errorCounting.notes ?? []).length > 0;

  if (!hasContent) return null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
      <h3 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
        <ClipboardList className="w-4 h-4 text-indigo-600" />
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
            {((errorCounting.fullMistakes ?? []).length
              ? (errorCounting.fullMistakes ?? [])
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
            {((errorCounting.halfMistakes ?? []).length
              ? (errorCounting.halfMistakes ?? [])
              : ["None"]
            ).map((m, i) => (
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

      <NoteList items={errorCounting.notes ?? []} />
    </div>
  );
}

// ======================================================
// SMALL UI PIECES
// ======================================================

const BADGE_TONES = {
  indigo: "bg-indigo-50 text-indigo-700 border-indigo-200",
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
          <span className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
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
      <dt className="text-xs font-bold uppercase tracking-wide text-slate-400">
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
          accent ? "font-bold text-indigo-700" : "font-semibold"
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

// Loading placeholder in the same style as the exam list page:
// dark gradient hero + white rounded cards, so nothing jumps when data arrives.
function DetailsSkeleton() {
  return (
    <div
      className="space-y-5"
      aria-busy="true"
      aria-label="Loading exam details"
    >
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 sm:p-8">
        <div className="max-w-3xl animate-pulse space-y-3">
          <div className="h-6 w-48 rounded-full bg-white/10" />
          <div className="h-7 w-3/4 rounded bg-white/10" />
          <div className="h-4 w-full rounded bg-white/10" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white lg:col-span-2" />
        <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}
