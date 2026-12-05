import { useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  LockKeyhole,
  Search,
  Keyboard,
  Clock3,
  FileText,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { getAccessToken, getApiErrorMessage } from "../../../shared/api/axios";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import type { TypingPassage } from "../types/typingExam.types";
import { countWords, formatDuration } from "../utils/format";

type PassageFilter = "ALL" | "DEMO" | "LOGIN_REQUIRED";

export function PassageSelectionPage() {
  const { examId = "" } = useParams();
  const navigate = useNavigate();

  const [filter, setFilter] = useState<PassageFilter>("ALL");
  const [search, setSearch] = useState("");
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [startingPassageId, setStartingPassageId] = useState<string | null>(
    null,
  );
  const [startError, setStartError] = useState<string | null>(null);

  const { data: exams } = useAsyncData(
    () => typingExamApi.getTypingExams(),
    [],
  );

  const {
    data: passages,
    loading,
    error,
  } = useAsyncData(() => typingExamApi.getExamPassages(examId), [examId]);

  const exam = exams?.find((item) => item._id === examId);
  const isAuthenticated = Boolean(getAccessToken());

  // Filter passages by search and access type.
  const filteredPassages = useMemo(() => {
    return (passages ?? []).filter((passage) => {
      const matchesSearch = passage.title
        .toLowerCase()
        .includes(search.trim().toLowerCase());

      const isDemo = passage.guestAccess === true;

      const matchesFilter =
        filter === "ALL" ||
        (filter === "DEMO" && isDemo) ||
        (filter === "LOGIN_REQUIRED" && !isDemo);

      return matchesSearch && matchesFilter;
    });
  }, [passages, search, filter]);

  const demoCount =
    passages?.filter((passage) => passage.guestAccess === true).length ?? 0;

  const lockedCount = (passages?.length ?? 0) - demoCount;

  // Start exactly one server-side attempt before opening the workspace.
  const startPassage = async (passage: TypingPassage) => {
    if (!examId || startingPassageId !== null) return;

    const isDemoAccessible = passage.guestAccess === true;

    // Guests can only start demo-accessible passages.
    if (!isAuthenticated && !isDemoAccessible) {
      navigate(ROUTES.login, {
        state: {
          from: ROUTES.typingTest(examId, passage._id),
        },
      });
      return;
    }

    setStartingPassageId(passage._id);
    setStartError(null);

    try {
      // Category and other candidate-specific information
      // are determined and validated by the server.
      const payload = {
        examId,
        passageId: passage._id,
      };

      // Authenticated users get a real practice attempt.
      // Guests get a demo attempt.
      const result = isAuthenticated
        ? await typingExamApi.startAttempt(payload)
        : await typingExamApi.startDemoAttempt(payload);

      if (!result?.attemptId) {
        throw new Error("The server did not return an attempt ID.");
      }

      const storageKey = `typing-attempt:${examId}:${passage._id}`;

      sessionStorage.setItem(storageKey, result.attemptId);

      navigate(ROUTES.typingTest(examId, passage._id), {
        state: {
          attemptId: result.attemptId,
          durationSeconds: result.durationSeconds,
          startedAt: result.startedAt,
          categoryGroup: result.categoryGroup,
        },
      });
    } catch (error) {
      setStartError(getApiErrorMessage(error));
    } finally {
      setStartingPassageId(null);
    }
  };

  const toggleBookmark = (passageId: string) => {
    setBookmarks((current) =>
      current.includes(passageId)
        ? current.filter((id) => id !== passageId)
        : [...current, passageId],
    );
  };

  return (
    <div className="min-h-screen bg-[#f6f9ff] text-slate-900">
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-7">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-blue-700">
              <BookOpen className="h-4 w-4" />
              TYPING PRACTICE
              <span className="text-slate-300">/</span>
              PASSAGE LIBRARY
            </div>

            <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              Choose Your Passage
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Select a passage and start your typing practice.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Stat value={String(passages?.length ?? 0)} label="Passages" />
            <Stat value={String(bookmarks.length)} label="Saved" />
          </div>
        </div>

        {/* Exam information */}
        {exam && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-white px-4 py-3 shadow-sm">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Keyboard className="h-5 w-5" />
              </div>

              <div className="min-w-0">
                <h2 className="truncate text-sm font-extrabold text-slate-900">
                  {exam.name}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {exam.authority} · {exam.examType}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <InfoBadge
                icon={<Clock3 className="h-3.5 w-3.5" />}
                label={formatDuration(exam.durationSeconds)}
              />
              <InfoBadge label={exam.language} />
            </div>
          </div>
        )}

        {/* Start API error */}
        {startError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{startError}</p>
          </div>
        )}

        {/* Passage loading and error */}
        {loading && (
          <div className="mt-5">
            <LoadingState label="Loading exam passages..." />
          </div>
        )}

        {!loading && error && (
          <div className="mt-5">
            <ErrorState message={error} />
          </div>
        )}

        {!loading && !error && (
          <>
            {/* Filters and search */}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                <FilterButton
                  active={filter === "ALL"}
                  onClick={() => setFilter("ALL")}
                >
                  All Passages
                  <span>{passages?.length ?? 0}</span>
                </FilterButton>

                <FilterButton
                  active={filter === "DEMO"}
                  onClick={() => setFilter("DEMO")}
                >
                  Demo
                  <span>{demoCount}</span>
                </FilterButton>

                <FilterButton
                  active={filter === "LOGIN_REQUIRED"}
                  onClick={() => setFilter("LOGIN_REQUIRED")}
                >
                  Login Required
                  <span>{lockedCount}</span>
                </FilterButton>
              </div>

              <div className="relative w-full sm:max-w-xs">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search passages..."
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            {/* Available passages */}
            <div className="mb-3 mt-5 flex items-center justify-between">
              <p className="text-sm font-bold text-slate-700">
                Available Passages
              </p>
              <p className="text-xs text-slate-500">
                {filteredPassages.length} found
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredPassages.map((passage, index) => {
                const bookmarked = bookmarks.includes(passage._id);
                const isDemo = passage.guestAccess === true;
                const locked = !isDemo && !isAuthenticated;
                const isStarting = startingPassageId === passage._id;
                const words = passage.wordCount ?? countWords(passage.text);

                return (
                  <article
                    key={passage._id}
                    className="group flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                          <FileText className="h-4 w-4" />
                        </div>

                        <span className="text-xs font-bold text-slate-400">
                          PASSAGE {String(index + 1).padStart(2, "0")}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleBookmark(passage._id)}
                        title={
                          bookmarked ? "Remove bookmark" : "Bookmark passage"
                        }
                        aria-label={
                          bookmarked ? "Remove bookmark" : "Bookmark passage"
                        }
                        className={`rounded-lg border p-2 transition ${
                          bookmarked
                            ? "border-blue-200 bg-blue-50 text-blue-700"
                            : "border-slate-200 text-slate-400 hover:bg-slate-50 hover:text-blue-600"
                        }`}
                      >
                        <Bookmark
                          className="h-4 w-4"
                          fill={bookmarked ? "currentColor" : "none"}
                        />
                      </button>
                    </div>

                    <div className="mt-3 min-h-[66px]">
                      <h3 className="line-clamp-2 text-sm font-extrabold leading-5 text-slate-900">
                        {passage.title}
                      </h3>

                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                        {passage.source || "Practice passage"} ·{" "}
                        {passage.language}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                        <FileText className="h-3.5 w-3.5 text-slate-400" />
                        {words} words
                      </div>

                      <span className="h-3 w-px bg-slate-200" />

                      <div
                        className={`flex items-center gap-1 text-xs font-bold ${
                          locked ? "text-amber-600" : "text-emerald-600"
                        }`}
                      >
                        {locked ? (
                          <LockKeyhole className="h-3.5 w-3.5" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {locked ? "Login required" : "Available"}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void startPassage(passage)}
                      disabled={startingPassageId !== null}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2.5 text-xs font-extrabold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isStarting
                        ? "Starting Test..."
                        : locked
                          ? "Unlock Passage"
                          : "Start Typing Test"}

                      {isStarting ? (
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      ) : locked ? (
                        <LockKeyhole className="h-3.5 w-3.5" />
                      ) : (
                        <BookOpen className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </article>
                );
              })}
            </div>

            {/* Empty state */}
            {filteredPassages.length === 0 && (
              <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
                <Search className="mx-auto h-8 w-8 text-slate-300" />

                <h3 className="mt-3 text-sm font-bold text-slate-800">
                  No passages found
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Try another search or select a different filter.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setFilter("ALL");
                    setStartError(null);
                  }}
                  className="mt-3 text-xs font-bold text-blue-700 hover:text-blue-800"
                >
                  Clear filters
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

// ======================================================
// SMALL UI COMPONENTS
// ======================================================

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-[76px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-center">
      <p className="text-lg font-black leading-5 text-slate-900">{value}</p>
      <p className="mt-1 text-[10px] font-semibold text-slate-500">{label}</p>
    </div>
  );
}

function InfoBadge({ icon, label }: { icon?: ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-600">
      {icon}
      {label}
    </span>
  );
}

function FilterButton({
  children,
  active,
  onClick,
}: {
  children: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
        active
          ? "bg-blue-600 text-white shadow-sm"
          : "border border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:text-blue-700"
      }`}
    >
      {children}
    </button>
  );
}
