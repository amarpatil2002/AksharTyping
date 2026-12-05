import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Clock3, FileText, Send } from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { getApiErrorMessage } from "../../../shared/api/axios";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import type { SubmitAttemptResponse } from "../types/typingExam.types";
import { countWords, formatDuration } from "../utils/format";

type NavigationState = {
  attemptId?: string;
  durationSeconds?: number;
  startedAt?: string;
};

type TypingEvent = {
  sequence: number;
  elapsedMs: number;
};

/**
 * Counts words that have been completed.
 *
 * A word is considered completed when followed by whitespace.
 * The final unfinished word is recorded during submission.
 */
function countCompletedWords(text: string): number {
  if (!text.trim()) return 0;

  const words = text.trim().split(/\s+/);

  return /\s$/.test(text) ? words.length : words.length - 1;
}

export function TypingWorkspacePage() {
  const { examId = "", passageId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const routeState = (location.state ?? {}) as NavigationState;
  const storageKey = `typing-attempt:${examId}:${passageId}`;

  const attemptId =
    routeState.attemptId || sessionStorage.getItem(storageKey) || "";

  const [typedText, setTypedText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Keep timing and events outside React state to avoid re-rendering per event.
  const typingEventsRef = useRef<TypingEvent[]>([]);
  const completedWordCountRef = useRef(0);

  // Use the attempt start time when supplied by the server/navigation state.
  // performance.now() provides monotonic elapsed timing after page mount.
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

  const getElapsedMs = (): number => {
    if (typingOriginPerformanceRef.current === null) {
      // Fallback when startedAt was not supplied.
      typingOriginPerformanceRef.current = performance.now();
      elapsedAtMountRef.current = 0;
    }

    return (
      (elapsedAtMountRef.current ?? 0) +
      (performance.now() - typingOriginPerformanceRef.current)
    );
  };

  const handleTypingChange = (value: string) => {
    setTypedText(value);

    const completedWords = countCompletedWords(value);
    const previousCompletedWords = completedWordCountRef.current;

    if (completedWords > previousCompletedWords) {
      const elapsedMs = Math.round(getElapsedMs());

      // Add an event for every newly completed word.
      // Pasted text may complete multiple words at the same timestamp.
      for (
        let sequence = previousCompletedWords + 1;
        sequence <= completedWords;
        sequence++
      ) {
        typingEventsRef.current.push({
          sequence,
          elapsedMs,
        });
      }
    } else if (completedWords < previousCompletedWords) {
      // Remove events for words that were deleted.
      typingEventsRef.current.length = completedWords;
    }

    completedWordCountRef.current = completedWords;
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

  const loading = examsLoading || passagesLoading;
  const error = examsError || passagesError;

  const progress = useMemo(() => {
    if (!passage?.text.length) return 0;

    return Math.min(
      100,
      Math.round((typedText.length / passage.text.length) * 100),
    );
  }, [passage, typedText]);

  const submit = async () => {
    if (!attemptId || submitting || typedText.length === 0) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const finalTypingEvents = [...typingEventsRef.current];

      // Include the final word if it has no trailing whitespace.
      const totalWords = countWords(typedText);

      while (finalTypingEvents.length < totalWords) {
        finalTypingEvents.push({
          sequence: finalTypingEvents.length + 1,
          elapsedMs: Math.round(getElapsedMs()),
        });
      }

      const response: SubmitAttemptResponse = await typingExamApi.submitAttempt(
        attemptId,
        {
          submissionId:
            globalThis.crypto?.randomUUID?.() ??
            `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          typedText,
          typingEvents: finalTypingEvents,
        },
      );

      if (!response.result) {
        throw new Error("The server did not return the exam result.");
      }

      sessionStorage.removeItem(storageKey);

      navigate(
        `/typing-exams/${encodeURIComponent(examId)}/results/${encodeURIComponent(attemptId)}`,
        {
          replace: true,
          state: {
            result: response.result,
            examName: exam?.name ?? "Typing Examination",
            passageTitle: passage?.title ?? "Typing Passage",
            expectedText: passage?.text ?? "",
            typedText,
            idempotent: response.idempotent ?? false,
          },
        },
      );
    } catch (requestError) {
      setSubmitError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <LoadingState label="Loading typing workspace..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <ErrorState message={error} />
      </div>
    );
  }

  if (!passage || !exam) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <ErrorState message="This exam passage could not be found." />
        <Link
          className="mt-4 inline-flex text-sm font-bold text-blue-700"
          to={ROUTES.typingExamPassageList(examId)}
        >
          Back to passages
        </Link>
      </div>
    );
  }

  if (!attemptId) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <ErrorState message="This typing attempt has expired or is missing. Start the passage again to create a new attempt." />
        <Link
          className="mt-4 inline-flex text-sm font-bold text-blue-700"
          to={ROUTES.typingExamPassageList(examId)}
        >
          Back to passages
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f9ff] px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <main className="mx-auto max-w-5xl">
        <Link
          to={ROUTES.typingExamPassageList(examId)}
          className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-blue-700"
        >
          <ArrowLeft size={16} />
          Back to passages
        </Link>

        <header className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0b1f45] p-5 text-white sm:p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-200">
              {exam.name}
            </p>
            <h1 className="mt-1 text-2xl font-black">{passage.title}</h1>
            <p className="mt-1 text-sm text-blue-100">
              {exam.language} ·{" "}
              {formatDuration(
                routeState.durationSeconds ?? exam.durationSeconds,
              )}
            </p>
          </div>

          <div className="rounded-xl bg-white/10 px-4 py-3">
            <p className="text-xs text-blue-200">Progress</p>
            <p className="mt-1 text-xl font-black">{progress}%</p>
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-lg font-black">Type the passage</h2>
            <p className="mt-1 text-sm text-slate-500">
              Type the text below, then submit when you are finished.
            </p>

            <div
              dir={
                passage.language.toLowerCase().includes("hindi")
                  ? "rtl"
                  : "auto"
              }
              className="mt-5 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-5 text-lg leading-9"
            >
              {passage.text}
            </div>

            <label
              htmlFor="typing-answer"
              className="mt-5 block text-sm font-bold"
            >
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
              disabled={submitting}
              placeholder="Click here and start typing..."
              className="mt-2 min-h-48 w-full resize-y rounded-xl border border-slate-200 p-4 text-base leading-8 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100 disabled:bg-slate-50"
            />

            {submitError && (
              <div
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {submitError}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {typedText.length} characters · {countWords(typedText)} words
              </p>

              <button
                type="button"
                onClick={() => void submit()}
                disabled={submitting || typedText.length === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit exam"}
                <Send size={16} />
              </button>
            </div>
          </section>

          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-black">Exam details</h2>

            <div className="mt-4 space-y-3 text-sm">
              <p className="flex items-center gap-2 text-slate-600">
                <Clock3 size={16} className="text-blue-600" />
                {formatDuration(
                  routeState.durationSeconds ?? exam.durationSeconds,
                )}
              </p>

              <p className="flex items-center gap-2 text-slate-600">
                <FileText size={16} className="text-blue-600" />
                {passage.wordCount ?? countWords(passage.text)} words
              </p>

              <p className="text-slate-500">{passage.language}</p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
