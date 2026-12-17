import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Search } from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
// Adjust these two paths to where your files live.
import { typingExamApi } from "../../typing-exam/services/typingExamApi";
import type { ExamWithSpecification } from "../../typing-exam/types/typingExam.types";

const NOT_SPECIFIED = "See official notification";

const titleCase = (value: string) =>
  value
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

const minutes = (seconds: number) => `${Math.round(seconds / 60)} min`;

function toCard({ exam, specification }: ExamWithSpecification) {
  const { quickFacts, speedRequirements = [] } = specification;

  const region =
    exam.scope === "CENTRAL"
      ? "Central"
      : titleCase(exam.state || exam.scope || "Other");

  // Pass speeds first. A full-marks benchmark is not a pass mark, so label it.
  const qualifying = speedRequirements.filter(
    (s) => s.purpose === "QUALIFYING_SPEED",
  );
  const speeds = (qualifying.length ? qualifying : speedRequirements).map(
    (s) =>
      `${s.speed.value} ${s.speed.unit === "CHARACTERS_PER_MINUTE" ? "CPM" : s.speed.unit} ${s.language}` +
      (s.purpose === "FULL_MARKS_BENCHMARK" ? " (for full marks)" : ""),
  );

  const seconds = quickFacts.totalDurationSeconds ?? exam.durationSeconds;

  const notes: string[] = [];
  if (quickFacts.description) notes.push(quickFacts.description);
  if (quickFacts.maximumMarks != null)
    notes.push(`Maximum marks: ${quickFacts.maximumMarks}`);
  if (quickFacts.minimumPassingMarks != null)
    notes.push(`Minimum passing marks: ${quickFacts.minimumPassingMarks}`);
  if (quickFacts.compensatoryTimeSeconds)
    notes.push(
      `Compensatory time: ${minutes(quickFacts.compensatoryTimeSeconds)} extra`,
    );

  return {
    id: exam._id,
    name: exam.name,
    posts: `${exam.authority} · ${exam.post}`,
    region,
    languages:
      quickFacts.language || exam.textMetadata?.language || NOT_SPECIFIED,
    speed: speeds.length ? [...new Set(speeds)].join(" · ") : NOT_SPECIFIED,
    seconds,
    duration: seconds ? minutes(seconds) : NOT_SPECIFIED,
    format: titleCase(quickFacts.nature || `${exam.examType} based test`),
    notes,
  };
}

type ExamCard = ReturnType<typeof toCard>;

export function useExamCards() {
  const [exams, setExams] = useState<ExamCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const list = await typingExamApi.getExamSpecificationList();
      setExams(list.map(toCard));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { exams, loading, error, reload: load };
}

export function ExamGuide({
  exams,
  loading,
  error,
  reload,
}: ReturnType<typeof useExamCards>) {
  const [region, setRegion] = useState("All");
  const [query, setQuery] = useState("");

  const regions = useMemo(
    () => ["All", ...new Set(exams.map((e) => e.region))],
    [exams],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exams.filter(
      (e) =>
        (region === "All" || e.region === region) &&
        (!q || `${e.name} ${e.posts} ${e.languages}`.toLowerCase().includes(q)),
    );
  }, [exams, region, query]);

  return (
    <section id="requirements" className="scroll-mt-4 py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <p className="text-xs font-black uppercase tracking-[0.18em] text-indigo-600">
          REQUIREMENTS BY EXAM
        </p>
        <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
          Typing exam requirements
        </h2>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {regions.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                aria-pressed={region === r}
                className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                  region === r
                    ? "border-indigo-600 bg-indigo-600 text-white shadow"
                    : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exam or post…"
              aria-label="Search exam or post"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs font-semibold outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {loading && (
          <div className="mt-6 grid gap-4 md:grid-cols-2" aria-busy="true">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        )}

        {error && (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-white p-8 text-center text-xs font-semibold text-slate-600">
            <p>Could not load exams.</p>
            <button
              type="button"
              onClick={() => void reload()}
              className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 font-bold text-white"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {visible.map((e) => (
              <article
                key={e.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-slate-950">
                      {e.name}
                    </h3>
                    <p className="text-xs font-semibold text-slate-500">
                      {e.posts}
                    </p>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                    {e.region}
                  </span>
                </div>

                <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-[90px_1fr]">
                  <dt className="font-bold text-slate-400">Languages</dt>
                  <dd className="font-semibold text-slate-700">
                    {e.languages}
                  </dd>
                  <dt className="font-bold text-slate-400">Speed</dt>
                  <dd className="font-semibold text-slate-700">{e.speed}</dd>
                  <dt className="font-bold text-slate-400">Duration</dt>
                  <dd className="font-semibold text-slate-700">{e.duration}</dd>
                  <dt className="font-bold text-slate-400">Format</dt>
                  <dd className="font-semibold text-slate-700">{e.format}</dd>
                </dl>

                <ul className="mt-3 space-y-1">
                  {e.notes.map((note) => (
                    <li
                      key={note}
                      className="flex items-start gap-2 text-xs text-slate-600"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
                      {note}
                    </li>
                  ))}
                </ul>

                <Link
                  to={`${ROUTES.typingExams}?q=${encodeURIComponent(e.name)}`}
                  className="group mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-700 hover:text-indigo-900"
                >
                  View exam
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </article>
            ))}
          </div>
        )}

        {!loading && !error && visible.length === 0 && (
          <p className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs font-semibold text-slate-500">
            No exams match your filters.
          </p>
        )}

        <p className="mt-4 text-xs text-slate-500">
          Figures are indicative. Always confirm with the latest official
          recruitment notice.
        </p>
      </div>
    </section>
  );
}

export function ExamGuidePage() {
  const examList = useExamCards();
  return <ExamGuide {...examList} />;
}
