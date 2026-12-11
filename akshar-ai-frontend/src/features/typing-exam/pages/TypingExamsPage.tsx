import { useMemo, useState } from "react";
import { Search, SlidersHorizontal, X, GraduationCap } from "lucide-react";

import { useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import type { ExamWithSpecification } from "../types/typingExam.types";
import { ExamCard } from "../components/ExamCard";
import { ErrorState, LoadingState } from "../components/AsyncState";

type ScopeFilter = "ALL" | "CENTRAL" | "STATE";

export function TypingExamsPage() {
  // One request: every exam together with its summary specification.
  const { data, loading, error, reload } = useAsyncData(
    () => typingExamApi.getExamSpecificationList(),
    [],
  );

  const items = useMemo(() => data ?? [], [data]);
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState<ScopeFilter>("ALL");
  const [authority, setAuthority] = useState("ALL");
  const [language, setLanguage] = useState("ALL");

  const authorities = useMemo(
    () =>
      [
        ...new Set(items.map(({ exam }) => exam.authority).filter(Boolean)),
      ].sort(),
    [items],
  );

  const languages = useMemo(
    () =>
      [
        ...new Set(
          items.map(({ exam }) => exam.textMetadata.language).filter(Boolean),
        ),
      ].sort(),
    [items],
  );

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter(({ exam, specification }: ExamWithSpecification) => {
      const searchableFields = [
        exam.name,
        exam.code,
        exam.authority,
        exam.post,
        exam.state,
        specification.quickFacts.officialName,
      ];
      const matchesSearch =
        !query ||
        searchableFields.some((value) => value?.toLowerCase().includes(query));
      const matchesScope = scope === "ALL" || exam.scope === scope;
      const matchesAuthority =
        authority === "ALL" || exam.authority === authority;
      const matchesLanguage =
        language === "ALL" || exam.textMetadata.language === language;

      return (
        matchesSearch && matchesScope && matchesAuthority && matchesLanguage
      );
    });
  }, [items, search, scope, authority, language]);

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

  return (
    <div className="min-h-screen bg-[#f6f9ff] text-slate-900">
      <main className="mx-auto max-w-6xl px-4 py-3 sm:px-6 sm:py-4 lg:px-8">
        <section className="flex flex-col gap-2 border-b border-slate-200/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-1 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-blue-700">
              <GraduationCap className="h-3.5 w-3.5" />
              AKSHAR AI <span className="text-slate-300">/</span> EXAMINATION
              CATALOGUE
            </div>
            <h1 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
              Typing Examinations
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              Explore government typing exams and practise with exam-specific
              passages.
            </p>
          </div>

          <div className="flex w-fit items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <GraduationCap className="h-4 w-4" />
            </div>
            <div>
              <p className="text-lg font-black leading-5 text-slate-950">
                {items.length}
              </p>
              <p className="text-[10px] font-semibold text-slate-500">
                Active Examinations
              </p>
            </div>
          </div>
        </section>

        <section className="mt-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
          <div className="grid gap-2 md:grid-cols-[1.5fr_1fr_1fr]">
            <label className="relative block">
              <span className="sr-only">Search examinations</span>
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search exam, authority, post or code..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-[#f8faff] pl-9 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </label>

            <select
              aria-label="Filter by authority"
              value={authority}
              onChange={(event) => setAuthority(event.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="ALL">All Authorities</option>
              {authorities.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by language"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold capitalize text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="ALL">All Languages</option>
              {languages.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2">
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
              <SlidersHorizontal className="h-3.5 w-3.5" /> Scope
            </span>
            {(["ALL", "CENTRAL", "STATE"] as ScopeFilter[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setScope(item)}
                aria-pressed={scope === item}
                className={`rounded-md px-3 py-1.5 text-[11px] font-bold transition ${
                  scope === item
                    ? "bg-blue-600 text-white"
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
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-bold text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <X className="h-3 w-3" /> Clear
              </button>
            )}
          </div>
        </section>

        <section className="mt-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-slate-950">
                Available Examinations
              </h2>
              <p className="text-[11px] text-slate-500">
                Select an examination to view its details and requirements.
              </p>
            </div>
            <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-600">
              {filteredItems.length}{" "}
              {filteredItems.length === 1 ? "Exam" : "Exams"} Found
            </span>
          </div>

          {loading && <LoadingState label="Loading typing examinations..." />}
          {!loading && error && <ErrorState message={error} onRetry={reload} />}

          {!loading && !error && filteredItems.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => (
                <ExamCard key={item.exam._id} item={item} />
              ))}
            </div>
          )}

          {!loading && !error && filteredItems.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                <Search className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-extrabold text-slate-900">
                No Examinations Found
              </h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
                {items.length === 0
                  ? "No examinations are available right now."
                  : "No examinations match your search or selected filters. Try changing your search terms."}
              </p>
              {items.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
                >
                  Reset Filters
                </button>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
