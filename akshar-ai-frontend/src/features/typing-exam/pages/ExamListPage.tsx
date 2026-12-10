import { useMemo, useState } from "react";

import { ExamCard } from "../components/ExamCard";
import { ErrorState, SkeletonBlock } from "../components/ui";
import { useAsync } from "../hooks/useAsync";
import { typingExamApi } from "../api/typingExam.api";
import type { ExamWithSpecification } from "../types/typingExam.types";
import { capitalize, getErrorMessage } from "../utils/typingExam.utils";

export default function ExamListPage() {
  const { data, loading, error, reload } = useAsync(
    (signal) => typingExamApi.getExamSpecificationList({ signal }),
    [],
  );

  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState("all");

  const items = data ?? [];

  const languages = useMemo(
    () =>
      Array.from(new Set(items.map((item) => item.exam.textMetadata.language))),
    [items],
  );

  // Filter, then group by authority so related exams sit together.
  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase();

    const visible = items.filter(({ exam, specification }) => {
      if (language !== "all" && exam.textMetadata.language !== language) {
        return false;
      }
      if (!needle) return true;
      return [
        exam.name,
        exam.post,
        exam.authority,
        exam.state ?? "",
        specification.quickFacts.officialName ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });

    const byAuthority = new Map<string, ExamWithSpecification[]>();
    for (const item of visible) {
      const list = byAuthority.get(item.exam.authority) ?? [];
      list.push(item);
      byAuthority.set(item.exam.authority, list);
    }
    return Array.from(byAuthority.entries());
  }, [items, query, language]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Typing exams</h1>
        <p className="mt-1 text-sm text-gray-600">
          Choose an exam to see its rules and practise with its passages.
        </p>
      </header>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="exam-search">
          Search exams
        </label>
        <input
          id="exam-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by exam, post or authority"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 sm:max-w-sm"
        />

        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Language"
        >
          {["all", ...languages].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setLanguage(value)}
              aria-pressed={language === value}
              className={`rounded-full border px-3 py-1.5 text-sm ${
                language === value
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              {value === "all" ? "All languages" : capitalize(value)}
            </button>
          ))}
        </div>
      </div>

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <SkeletonBlock key={index} className="h-52" />
          ))}
        </div>
      )}

      {!loading && error != null && (
        <ErrorState
          message={getErrorMessage(error, "Could not load the exams.")}
          onRetry={reload}
        />
      )}

      {!loading && error == null && groups.length === 0 && (
        <p className="rounded-xl border border-dashed border-gray-300 p-8 text-center text-sm text-gray-600">
          {items.length === 0
            ? "No exams are available yet."
            : "No exams match your search."}
        </p>
      )}

      {!loading &&
        error == null &&
        groups.map(([authority, list]) => (
          <section key={authority} className="mb-8" aria-label={authority}>
            <h2 className="mb-3 text-lg font-semibold text-gray-900">
              {authority}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((item) => (
                <ExamCard key={item.exam._id} item={item} />
              ))}
            </div>
          </section>
        ))}
    </main>
  );
}
