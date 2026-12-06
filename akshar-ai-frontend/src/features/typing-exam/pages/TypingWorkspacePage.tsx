import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Clock3,
  FileText,
  Send,
  Settings2,
  Eye,
  EyeOff,
  Type,
  Moon,
  Sun,
  Maximize2,
  Minimize2,
  RotateCcw,
  UserRound,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { getAccessToken, getApiErrorMessage } from "../../../shared/api/axios";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import type { SubmitAttemptResponse } from "../types/typingExam.types";
import { countWords } from "../utils/format";

type NavigationState = {
  attemptId?: string;
  durationSeconds?: number;
  startedAt?: string;
  isDemo?: boolean;
  userName?: string;
  guestName?: string;
  user?: { name?: string };
};

type PerformanceSnapshot = { elapsedSeconds: number; typedText: string };
type FontFamily = "sans" | "serif" | "mono";

const SNAPSHOT_INTERVAL_SECONDS = 60;

export function TypingWorkspacePage() {
  const { examId = "", passageId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = (location.state ?? {}) as NavigationState;
  const storageKey = `typing-attempt:${examId}:${passageId}`;

  const attemptId =
    routeState.attemptId || sessionStorage.getItem(storageKey) || "";

  const isDemo = routeState.isDemo === true;
  const isAuthenticated = Boolean(getAccessToken()) && !isDemo;
  const candidateName = isDemo
    ? routeState.guestName?.trim() || "Guest"
    : routeState.userName?.trim() ||
      routeState.user?.name?.trim() ||
      "Signed-in user";

  const [typedText, setTypedText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Workspace preferences
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showPassage, setShowPassage] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [fontSize, setFontSize] = useState(19);
  const [fontFamily, setFontFamily] = useState<FontFamily>("sans");
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);
  const [splitPassage, setSplitPassage] = useState(true);
  const [remainingSeconds, setRemainingSeconds] = useState(
    routeState.durationSeconds ?? 600,
  );

  const performanceTimelineRef = useRef<PerformanceSnapshot[]>([]);
  const typedTextRef = useRef("");
  const lastSnapshotElapsedRef = useRef(0);
  const autoSubmitTriggeredRef = useRef(false);
  const durationLimitRef = useRef(
    routeState.durationSeconds ?? Number.POSITIVE_INFINITY,
  );

  const mountPerformanceRef = useRef(performance.now());
  const startedAtTimestamp = routeState.startedAt
    ? Date.parse(routeState.startedAt)
    : NaN;

  const elapsedAtMountRef = useRef<number | null>(
    Number.isFinite(startedAtTimestamp)
      ? Math.max(0, Date.now() - startedAtTimestamp)
      : null,
  );

  const typingOriginPerformanceRef = useRef<number | null>(
    elapsedAtMountRef.current !== null ? mountPerformanceRef.current : null,
  );

  const getElapsedMs = useCallback((): number => {
    if (typingOriginPerformanceRef.current === null) {
      typingOriginPerformanceRef.current = performance.now();
      elapsedAtMountRef.current = 0;
    }

    return (
      (elapsedAtMountRef.current ?? 0) +
      (performance.now() - typingOriginPerformanceRef.current)
    );
  }, []);

  const handleTypingChange = (value: string) => {
    typedTextRef.current = value;
    setTypedText(value);
  };

  const {
    data: exams,
    loading: examsLoading,
    error: examsError,
  } = useAsyncData(() => typingExamApi.getTypingExams(), []);

  const {
    data: passages,
    loading: passagesLoading,
    error: passagesError,
  } = useAsyncData(() => typingExamApi.getExamPassages(examId), [examId]);

  const exam = exams?.find((item) => item._id === examId);
  const passage = passages?.find((item) => item._id === passageId);

  const durationSeconds =
    routeState.durationSeconds ?? exam?.durationSeconds ?? 600;

  useEffect(() => {
    durationLimitRef.current = durationSeconds;
    setRemainingSeconds(durationSeconds);
  }, [durationSeconds]);

  // Keep elapsed time and performance snapshots in sync with the server start time.
  useEffect(() => {
    const timerId = window.setInterval(() => {
      const elapsedSeconds = Math.min(
        getElapsedMs() / 1000,
        durationLimitRef.current,
      );

      setRemainingSeconds(
        Math.max(0, Math.ceil(durationLimitRef.current - elapsedSeconds)),
      );

      if (
        typedTextRef.current.length > 0 &&
        elapsedSeconds - lastSnapshotElapsedRef.current >=
          SNAPSHOT_INTERVAL_SECONDS &&
        typedTextRef.current !==
          performanceTimelineRef.current.at(-1)?.typedText
      ) {
        performanceTimelineRef.current.push({
          elapsedSeconds: Number(elapsedSeconds.toFixed(3)),
          typedText: typedTextRef.current,
        });
        lastSnapshotElapsedRef.current = elapsedSeconds;
      }
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [attemptId, getElapsedMs]);

  useEffect(() => {
    const syncFullscreen = () =>
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));

    document.addEventListener("fullscreenchange", syncFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const toggleBrowserFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Browser fullscreen can be blocked by browser or device policy.
      // The workspace still fills the available application viewport.
    }
  };

  const progress = useMemo(() => {
    if (!passage?.text.length) return 0;
    return Math.min(
      100,
      Math.round((typedText.length / passage.text.length) * 100),
    );
  }, [passage, typedText]);

  const remainingTime = useMemo(() => {
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }, [remainingSeconds]);

  const fontClass =
    fontFamily === "serif"
      ? "font-serif"
      : fontFamily === "mono"
        ? "font-mono"
        : "font-sans";

  const submit = async () => {
    if (!attemptId || submitting || typedText.length === 0) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const response: SubmitAttemptResponse = await typingExamApi.submitAttempt(
        attemptId,
        {
          submissionId:
            globalThis.crypto?.randomUUID?.() ??
            `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          typedText,
          performanceTimeline: [...performanceTimelineRef.current],
        },
      );

      if (!response.result) {
        throw new Error("The server did not return the exam result.");
      }

      sessionStorage.removeItem(storageKey);

      navigate(ROUTES.typingExamResult(examId, attemptId), {
        replace: true,
        state: {
          result: response.result,
          examName: exam?.name ?? "Typing Examination",
          passageTitle: passage?.title ?? "Typing Passage",
          expectedText: passage?.text ?? "",
          typedText,
          idempotent: response.idempotent ?? false,
          isDemo,
          userName: candidateName,
        },
      });
    } catch (requestError) {
      setSubmitError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  // Automatically submit a non-empty attempt when the exam timer expires.
  useEffect(() => {
    if (
      remainingSeconds === 0 &&
      !submitting &&
      !autoSubmitTriggeredRef.current &&
      typedTextRef.current.length > 0
    ) {
      autoSubmitTriggeredRef.current = true;
      void submit();
    }
    // submit is intentionally read from the current render; the ref prevents repeat submissions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds, submitting]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key === "Enter") {
        event.preventDefault();
        void submit();
      }
      if (event.key === "Escape") setSettingsOpen(false);
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  });

  const pageTheme = darkMode
    ? "bg-[#081326] text-slate-100"
    : "bg-[#edf3ff] text-slate-900";
  const mutedText = darkMode ? "text-slate-400" : "text-slate-500";
  const passageTheme = darkMode
    ? "border-slate-700 bg-[#0b192d] text-slate-200"
    : "border-blue-100 bg-[#f5f8ff] text-slate-800";

  if (examsLoading || passagesLoading) {
    return (
      <div className="fixed inset-0 z-40 grid place-items-center bg-[#edf3ff] px-4">
        <LoadingState label="Preparing your typing workspace..." />
      </div>
    );
  }

  if (examsError || passagesError) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-[#edf3ff] p-6">
        <div className="mx-auto max-w-3xl">
          <ErrorState
            message={examsError || passagesError || "Unable to load workspace."}
          />
        </div>
      </div>
    );
  }

  if (!passage || !exam) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-[#edf3ff] p-6">
        <div className="mx-auto max-w-3xl">
          <ErrorState message="This exam passage could not be found." />
          <Link
            className="mt-4 inline-flex text-sm font-bold text-blue-700"
            to={ROUTES.typingExamPassageList(examId)}
          >
            Back to passages
          </Link>
        </div>
      </div>
    );
  }

  if (!attemptId) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-[#edf3ff] p-6">
        <div className="mx-auto max-w-3xl">
          <ErrorState message="This typing attempt is missing. Start the passage again to create a new attempt." />
          <Link
            className="mt-4 inline-flex text-sm font-bold text-blue-700"
            to={ROUTES.typingExamPassageList(examId)}
          >
            Back to passages
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-[100] flex h-[100dvh] w-screen min-h-0 flex-col overflow-hidden ${pageTheme}`}
    >
      {/* Compact exam bar: the workspace uses the entire application viewport. */}
      <header
        className={`z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6 ${
          darkMode
            ? "border-slate-700 bg-[#081a33] text-white"
            : "border-blue-900/10 bg-[#102f78] text-white"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/15 text-sm font-black">
            A
          </div>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-semibold uppercase tracking-[.12em] text-blue-200">
              {exam.name}
            </p>
            <h1 className="truncate text-sm font-bold sm:text-base">
              {passage.title}
            </h1>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          {!focusMode && (
            <div className="hidden max-w-36 items-center gap-2 text-xs font-semibold text-blue-50 md:flex">
              <UserRound size={15} />
              <span className="truncate">{candidateName}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-blue-100">
                {isDemo ? "Guest" : isAuthenticated ? "Account" : "Candidate"}
              </span>
            </div>
          )}

          <div
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 font-mono text-sm font-black tabular-nums ${
              remainingSeconds <= 60
                ? "bg-red-500/20 text-red-100"
                : "bg-white/10 text-white"
            }`}
            aria-live="off"
          >
            <Clock3 size={15} />
            {remainingTime}
          </div>

          <button
            type="button"
            onClick={() => void toggleBrowserFullscreen()}
            className="hidden h-9 w-9 place-items-center rounded-lg border border-white/15 bg-white/10 transition hover:bg-white/20 sm:grid"
            title={
              isBrowserFullscreen ? "Exit full screen" : "Enter full screen"
            }
            aria-label={
              isBrowserFullscreen ? "Exit full screen" : "Enter full screen"
            }
          >
            {isBrowserFullscreen ? (
              <Minimize2 size={17} />
            ) : (
              <Maximize2 size={17} />
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setSettingsOpen((open) => !open)}
              aria-expanded={settingsOpen}
              className="flex h-9 items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-bold transition hover:bg-white/20 sm:text-sm"
            >
              <Settings2 size={16} />
              <span className="hidden sm:inline">Options</span>
              <ChevronDown
                size={13}
                className={
                  settingsOpen ? "rotate-180 transition" : "transition"
                }
              />
            </button>

            {settingsOpen && (
              <div
                className={`absolute right-0 top-full mt-2 max-h-[78vh] w-[min(320px,calc(100vw-24px))] overflow-y-auto rounded-xl border p-3 shadow-2xl ${
                  darkMode
                    ? "border-slate-700 bg-[#10213a] text-white"
                    : "border-blue-100 bg-white text-slate-800"
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <h2 className="text-sm font-black">Workspace options</h2>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(false)}
                    className="text-xs font-bold text-blue-600"
                  >
                    Done
                  </button>
                </div>

                <div className="mb-2 rounded-lg bg-blue-50 p-2.5 text-slate-800">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-blue-500">
                    Candidate
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-sm font-bold">
                    <UserRound size={14} />
                    <span className="truncate">{candidateName}</span>
                    <span className="ml-auto rounded bg-blue-100 px-2 py-1 text-[9px] font-black uppercase text-blue-700">
                      {isDemo ? "Guest" : "Logged in"}
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setDarkMode((value) => !value)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition hover:bg-blue-50 hover:text-blue-700"
                >
                  <span className="flex items-center gap-3">
                    {darkMode ? <Sun size={16} /> : <Moon size={16} />}
                    Dark mode
                  </span>
                  <span className="text-xs font-bold text-blue-600">
                    {darkMode ? "ON" : "OFF"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPassage((value) => !value)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition hover:bg-blue-50 hover:text-blue-700"
                >
                  <span className="flex items-center gap-3">
                    {showPassage ? <Eye size={16} /> : <EyeOff size={16} />}
                    Show original passage
                  </span>
                  <span className="text-xs font-bold text-blue-600">
                    {showPassage ? "ON" : "OFF"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSplitPassage((value) => !value)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition hover:bg-blue-50 hover:text-blue-700"
                >
                  <span className="flex items-center gap-3">
                    {splitPassage ? (
                      <PanelLeftClose size={16} />
                    ) : (
                      <PanelLeftOpen size={16} />
                    )}
                    Split-screen layout
                  </span>
                  <span className="text-xs font-bold text-blue-600">
                    {splitPassage ? "ON" : "OFF"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFocusMode((value) => !value);
                    setSettingsOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition hover:bg-blue-50 hover:text-blue-700"
                >
                  <span className="flex items-center gap-3">
                    {focusMode ? (
                      <Minimize2 size={16} />
                    ) : (
                      <Maximize2 size={16} />
                    )}
                    Focus mode
                  </span>
                  <span className="text-xs font-bold text-blue-600">
                    {focusMode ? "ON" : "OFF"}
                  </span>
                </button>

                <div className="my-2 border-t border-slate-200" />

                <div className="px-2 py-2">
                  <div className="mb-2 flex items-center justify-between text-sm font-bold">
                    <span className="flex items-center gap-2">
                      <Type size={15} /> Font size
                    </span>
                    <span className="text-blue-600">{fontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={14}
                    max={32}
                    step={1}
                    value={fontSize}
                    onChange={(event) =>
                      setFontSize(Number(event.target.value))
                    }
                    className="w-full accent-blue-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>Small</span>
                    <span>Large</span>
                  </div>
                </div>

                <div className="px-2 py-2">
                  <label className="mb-2 block text-sm font-bold">
                    Font family
                  </label>
                  <select
                    value={fontFamily}
                    onChange={(event) =>
                      setFontFamily(event.target.value as FontFamily)
                    }
                    className="w-full rounded-lg border border-blue-100 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500"
                  >
                    <option value="sans">Sans serif</option>
                    <option value="serif">Serif</option>
                    <option value="mono">Monospace</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDarkMode(false);
                    setShowPassage(true);
                    setSplitPassage(true);
                    setFocusMode(false);
                    setFontSize(19);
                    setFontFamily("sans");
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg border border-blue-100 px-3 py-2.5 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
                >
                  <RotateCcw size={14} />
                  Reset options
                </button>
                <p className={`mt-2 px-1 text-[10px] leading-4 ${mutedText}`}>
                  Exam-specific language and keyboard rules follow the selected
                  exam.
                </p>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Full-width split workspace with one thin center divider. */}
      <main
        className={`grid min-h-0 flex-1 overflow-hidden ${
          showPassage && splitPassage && !focusMode
            ? "grid-cols-1 lg:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)]"
            : "grid-cols-1"
        }`}
      >
        {showPassage && splitPassage && !focusMode && (
          <>
            <section
              className={`flex min-h-0 min-w-0 flex-col overflow-hidden ${passageTheme}`}
            >
              <div
                className={`flex h-12 shrink-0 items-center justify-between border-b px-5 ${darkMode ? "border-slate-700" : "border-slate-200"}`}
              >
                <h2 className="flex items-center gap-2 text-sm font-bold">
                  <FileText size={16} className="text-blue-500" />
                  Original passage
                </h2>
                <span className={`text-xs ${mutedText}`}>
                  {passage.wordCount ?? countWords(passage.text)} words
                </span>
              </div>
              <div
                dir={
                  passage.language.toLowerCase().includes("hindi")
                    ? "rtl"
                    : "auto"
                }
                className={`min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap px-6 py-5 leading-[1.9] ${fontClass}`}
                style={{ fontSize: `${fontSize}px` }}
              >
                {passage.text}
              </div>
            </section>
            <div
              className={darkMode ? "bg-slate-700" : "bg-slate-300"}
              aria-hidden="true"
            />
          </>
        )}

        {showPassage && !splitPassage && !focusMode && (
          <section
            className={`flex min-h-0 min-w-0 flex-col overflow-hidden border-r ${passageTheme}`}
          >
            <div
              className={`flex h-12 shrink-0 items-center justify-between border-b px-5 ${darkMode ? "border-slate-700" : "border-slate-200"}`}
            >
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <FileText size={16} className="text-blue-500" />
                Original passage
              </h2>
              <span className={`text-xs ${mutedText}`}>
                {passage.wordCount ?? countWords(passage.text)} words
              </span>
            </div>
            <div
              dir={
                passage.language.toLowerCase().includes("hindi")
                  ? "rtl"
                  : "auto"
              }
              className={`min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap px-6 py-5 leading-[1.9] ${fontClass}`}
              style={{ fontSize: `${fontSize}px` }}
            >
              {passage.text}
            </div>
          </section>
        )}

        <section
          className={`flex min-h-0 min-w-0 flex-col overflow-hidden ${
            darkMode ? "bg-[#0b192d] text-white" : "bg-white text-slate-900"
          }`}
        >
          <div
            className={`flex h-12 shrink-0 items-center justify-between gap-3 border-b px-5 ${darkMode ? "border-slate-700" : "border-slate-200"}`}
          >
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold">Your typing</h2>
              {!showPassage && (
                <button
                  type="button"
                  onClick={() => {
                    setShowPassage(true);
                    setSplitPassage(true);
                  }}
                  className="ml-2 inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                >
                  <Eye size={13} /> Show passage
                </button>
              )}
            </div>
            <div
              className={`flex shrink-0 items-center gap-3 text-[11px] font-medium sm:text-xs ${mutedText}`}
            >
              <span>{countWords(typedText)} words</span>
              <span className="h-4 w-px bg-current opacity-30" />
              <span>{typedText.length} characters</span>
            </div>
          </div>

          <label htmlFor="typing-answer" className="sr-only">
            Your typing
          </label>
          <textarea
            id="typing-answer"
            value={typedText}
            onChange={(event) =>
              handleTypingChange(event.target.value.slice(0, 30000))
            }
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            disabled={submitting || remainingSeconds === 0}
            placeholder="Start typing here..."
            dir={
              passage.language.toLowerCase().includes("hindi") ? "rtl" : "auto"
            }
            className={`min-h-0 w-full flex-1 resize-none border-0 px-6 py-5 leading-[1.9] outline-none focus:ring-0 disabled:opacity-60 ${fontClass} ${
              darkMode
                ? "bg-[#0b192d] text-slate-100 placeholder:text-slate-500"
                : "bg-white text-slate-900 placeholder:text-slate-300"
            }`}
            style={{
              fontSize: `${fontSize}px`,
              caretColor: darkMode ? "#38bdf8" : "#2563eb",
            }}
          />

          {submitError && (
            <div
              role="alert"
              className="mx-5 mb-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {submitError}
            </div>
          )}
        </section>
      </main>

      {/* Fixed bottom status bar keeps progress and submission always visible. */}
      <footer
        className={`flex min-h-14 shrink-0 items-center gap-4 border-t px-4 py-2 sm:px-6 ${
          darkMode
            ? "border-slate-700 bg-[#081a33] text-white"
            : "border-slate-200 bg-white text-slate-900"
        }`}
      >
        <div className="hidden shrink-0 items-center gap-2 text-xs font-bold sm:flex">
          <span>Progress</span>
          <span className="text-blue-600">{progress}%</span>
        </div>
        <div
          className={`h-2 min-w-0 flex-1 overflow-hidden rounded-full ${darkMode ? "bg-slate-700" : "bg-slate-100"}`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-700 to-cyan-400 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div
          className={`hidden shrink-0 items-center gap-3 text-xs sm:flex ${mutedText}`}
        >
          <span>{countWords(typedText)} words</span>
          <span className="h-4 w-px bg-current opacity-30" />
          <span>{typedText.length} chars</span>
        </div>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={submitting || typedText.length === 0}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-gradient-to-r from-blue-700 to-blue-600 px-4 text-xs font-bold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:px-6 sm:text-sm"
        >
          {submitting ? "Submitting..." : "Submit test"}
          <Send size={15} />
        </button>
      </footer>
    </div>
  );
}
