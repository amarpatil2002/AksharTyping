import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, X, GraduationCap } from "lucide-react";

import { Navbar } from "../../../components/layout/Navbar";

import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";

import type { TypingExam } from "../types/typingExam.types";

import { ExamCard } from "../components/ExamCard";
import { ErrorState, LoadingState } from "../components/AsyncState";

type ScopeFilter = "ALL" | "CENTRAL" | "STATE";

export function TypingExamsPage() {
  // ======================================================
  // FETCH EXAMINATIONS
  // ======================================================

  const { data, loading, error } = useAsyncData(
    () => typingExamApi.getTypingExams(),
    [],
  );

  const exams = useMemo(() => data ?? [], [data]);

  // ======================================================
  // FILTER STATES
  // ======================================================

  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<ScopeFilter>("ALL");
  const [authority, setAuthority] = useState("ALL");
  const [language, setLanguage] = useState("ALL");

  // ======================================================
  // DYNAMIC FILTER OPTIONS
  // ======================================================

  const authorities = useMemo(
    () =>
      [...new Set(exams.map((exam) => exam.authority).filter(Boolean))].sort(),
    [exams],
  );

  const languages = useMemo(
    () =>
      [...new Set(exams.map((exam) => exam.language).filter(Boolean))].sort(),
    [exams],
  );

  // ======================================================
  // FILTER EXAMINATIONS
  // ======================================================

  const filteredExams = useMemo(() => {
    const query = search.trim().toLowerCase();

    return exams.filter((exam: TypingExam) => {
      const searchableFields = [
        exam.name,
        exam.code,
        exam.authority,
        exam.post,
        exam.state,
      ];

      const matchesSearch =
        !query ||
        searchableFields.some((value) => value?.toLowerCase().includes(query));

      const matchesScope = scope === "ALL" || exam.scope === scope;

      const matchesAuthority =
        authority === "ALL" || exam.authority === authority;

      const matchesLanguage = language === "ALL" || exam.language === language;

      return (
        matchesSearch && matchesScope && matchesAuthority && matchesLanguage
      );
    });
  }, [exams, search, scope, authority, language]);

  // ======================================================
  // RESET FILTERS
  // ======================================================

  const resetFilters = () => {
    setSearch("");
    setScope("ALL");
    setAuthority("ALL");
    setLanguage("ALL");
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    scope !== "ALL" ||
    authority !== "ALL" ||
    language !== "ALL";

  // ======================================================
  // PAGE UI
  // ======================================================

  return (
    <div className="min-h-screen bg-[#f6f9ff] text-slate-900">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* ==================================================
            PAGE HEADER
        ================================================== */}

        <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
              <GraduationCap className="h-4 w-4" />
              Akshar AI · Examination Catalogue
            </div>

            <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
              Typing Exams
            </h1>

            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
              Explore government typing examinations, understand their
              requirements and practise with exam-specific passages.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <GraduationCap className="h-5 w-5" />
            </div>

            <div>
              <p className="text-xl font-black leading-6 text-slate-950">
                {exams.length}
              </p>

              <p className="text-xs font-semibold text-slate-500">
                Active Examinations
              </p>
            </div>
          </div>
        </section>

        {/* ==================================================
            SEARCH AND FILTER SECTION
        ================================================== */}

        <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr_1fr]">
            {/* Search */}

            <label className="relative block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search exam, authority, post or code..."
                className="h-11 w-full rounded-lg border border-slate-200 bg-[#f8faff] pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </label>

            {/* Authority Filter */}

            <select
              value={authority}
              onChange={(event) => setAuthority(event.target.value)}
              className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="ALL">All Authorities</option>

              {authorities.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            {/* Language Filter */}

            <select
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold capitalize text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="ALL">All Languages</option>

              {languages.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          {/* Scope Filters */}

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <span className="mr-2 inline-flex items-center gap-2 text-xs font-bold text-slate-500">
              <SlidersHorizontal className="h-4 w-4" />
              Exam Scope
            </span>

            {(["ALL", "CENTRAL", "STATE"] as ScopeFilter[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setScope(item)}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  scope === item
                    ? "bg-blue-600 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                }`}
              >
                {item === "ALL"
                  ? "All Exams"
                  : item === "CENTRAL"
                    ? "Central"
                    : "State"}
              </button>
            ))}

            {/* Clear Filters */}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <X className="h-3.5 w-3.5" />
                Clear Filters
              </button>
            )}
          </div>
        </section>

        {/* ==================================================
            EXAM LIST HEADER
        ================================================== */}

        <div className="mb-4 mt-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-950">
              Available Examinations
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Select an examination to view its details and typing requirements.
            </p>
          </div>

          <span className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600">
            {filteredExams.length}{" "}
            {filteredExams.length === 1 ? "Exam" : "Exams"} Found
          </span>
        </div>

        {/* ==================================================
            LOADING STATE
        ================================================== */}

        {loading && <LoadingState label="Loading typing examinations..." />}

        {/* ==================================================
            ERROR STATE
        ================================================== */}

        {!loading && error && <ErrorState message={error} />}

        {/* ==================================================
            EXAM CARDS
        ================================================== */}

        {!loading && !error && filteredExams.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filteredExams.map((exam) => (
              <ExamCard key={exam._id} exam={exam} />
            ))}
          </div>
        )}

        {/* ==================================================
            EMPTY STATE
        ================================================== */}

        {!loading && !error && filteredExams.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Search className="h-6 w-6" />
            </div>

            <h3 className="mt-4 text-base font-extrabold text-slate-900">
              No Examinations Found
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              We couldn't find any examinations matching your search. Try
              changing your search terms or filters.
            </p>

            <button
              type="button"
              onClick={resetFilters}
              className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
            >
              Reset Filters
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
