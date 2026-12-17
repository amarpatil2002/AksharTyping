import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Clock3,
  FileText,
  Gauge,
  Keyboard,
  Languages,
  Search,
  Target,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { ErrorState } from "../components/AsyncState";
import { TypingPortalLayout } from "../components/TypingPortalLayout";
import { prefetchAsyncData, useAsyncData } from "../hooks/useAsyncData";
import { typingExamApi } from "../services/typingExamApi";
import type { ExamWithSpecification } from "../types/typingExam.types";
import { formatMode, formatSpeed } from "../utils/examSpecification";
import { formatDuration, formatLanguage, formatScope } from "../utils/format";

const cleanLabel = (value?: string | null) => (value ?? "").replace(/_/g, " ");

const LANGUAGE_BADGE: Record<string, string> = {
  english: "bg-sky-50 text-sky-700 border-sky-200",
  marathi: "bg-amber-50 text-amber-800 border-amber-200",
  hindi: "bg-purple-50 text-purple-700 border-purple-200",
};

const SELECT_CLASS =
  "px-3.5 py-2.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500";

export function TypingExamsPage() {
  const { data, loading, error, reload } = useAsyncData(
    () => typingExamApi.getExamSpecificationList(),
    [],
    { cacheKey: "exam-spec-list" },
  );

  const [query, setQuery] = useState("");
  const [authority, setAuthority] = useState("ALL");
  const [language, setLanguage] = useState("ALL");
  const [scope, setScope] = useState("ALL");

  const items = useMemo(() => data ?? [], [data]);

  const authorities = useMemo(
    () => Array.from(new Set(items.map((i) => i.exam.authority))).sort(),
    [items],
  );
  const languages = useMemo(
    () =>
      Array.from(
        new Set(
          items.map((i) => i.exam.textMetadata?.language).filter(Boolean),
        ),
      ) as string[],
    [items],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(({ exam }) => {
      const matchesQuery =
        !q ||
        exam.name.toLowerCase().includes(q) ||
        exam.post.toLowerCase().includes(q) ||
        exam.code.toLowerCase().includes(q);
      return (
        matchesQuery &&
        (authority === "ALL" || exam.authority === authority) &&
        (language === "ALL" || exam.textMetadata?.language === language) &&
        (scope === "ALL" || exam.scope === scope)
      );
    });
  }, [items, query, authority, language, scope]);

  return (
    <TypingPortalLayout activeTab="exams">
      {/* Hero */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg border border-slate-800 relative overflow-hidden">
        <div className="relative z-10 max-w-3xl space-y-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-indigo-200">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {loading
              ? "Loading skill tests…"
              : `${items.length} Active Recruitment Skill Test${items.length === 1 ? "" : "s"} Available`}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Government Typing Examination Directory
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Select your target recruitment board to inspect official marking
            formulas, error counting rules, keyboard layouts, and practice
            passages.
          </p>
        </div>
        <div className="hidden lg:block absolute right-8 bottom-0 opacity-10 pointer-events-none">
          <Keyboard className="w-64 h-40" strokeWidth={1} />
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by exam name, post (Clerk, LDC, JSA), or code..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={authority}
            onChange={(e) => setAuthority(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Authority: All Boards</option>
            {authorities.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Language: All</option>
            {languages.map((l) => (
              <option key={l} value={l}>
                {formatLanguage(l)}
              </option>
            ))}
          </select>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            className={SELECT_CLASS}
          >
            <option value="ALL">Scope: State &amp; Central</option>
            <option value="STATE">State Level</option>
            <option value="CENTRAL">Central Level</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <ExamCardSkeletons />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 font-medium">
          No exams match your filter criteria.
        </div>
      ) : (
        <div className="grid animate-fade-in grid-cols-1 gap-5 motion-reduce:animate-none md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <ExamDirectoryCard key={item.exam._id} item={item} />
          ))}
        </div>
      )}
    </TypingPortalLayout>
  );
}

export default TypingExamsPage;

// ======================================================
// CARD
// ======================================================

function ExamDirectoryCard({ item }: { item: ExamWithSpecification }) {
  const navigate = useNavigate();
  const { exam, specification } = item;
  const meta = exam.textMetadata;

  // Start loading the details page data as soon as the user hovers the card.
  const prefetchExam = () =>
    prefetchAsyncData(`exam-start:${exam._id}`, () =>
      typingExamApi.getExamStartData(exam._id),
    );
  const layouts = meta?.keyboardLayouts?.map(cleanLabel).join(", ") ?? "";
  const mode = formatMode(specification.qualification.mode);

  const headline = specification.speedRequirements[0];
  const speedText = headline ? formatSpeed(headline.speed) : null;
  const passageWords = specification.typingRules.passageWordCount;

  const maxMarks =
    specification.scoring.enabled && specification.scoring.maximumMarks != null
      ? specification.scoring.maximumMarks
      : null;
  const passMarks = specification.scoring.minimumPassingMarks;
  const marksText =
    maxMarks != null
      ? passMarks != null
        ? `${maxMarks} (pass ${passMarks})`
        : String(maxMarks)
      : null;

  const langBadge =
    LANGUAGE_BADGE[meta?.language ?? ""] ?? "bg-slate-100 text-slate-700";

  return (
    <div
      onMouseEnter={prefetchExam}
      onFocus={prefetchExam}
      onTouchStart={prefetchExam}
      className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all flex flex-col justify-between gap-5"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg text-xs font-extrabold bg-slate-900 text-white">
              {exam.authority}
            </span>
            {meta?.language && (
              <span
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border capitalize ${langBadge}`}
              >
                {formatLanguage(meta.language)}
                {meta.script ? ` (${meta.script})` : ""}
              </span>
            )}
            <span className="px-2 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600">
              {formatScope(exam.scope)}
              {exam.state ? ` • ${cleanLabel(exam.state)}` : ""}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            ACTIVE
          </span>
        </div>

        <div>
          <h3 className="text-lg font-extrabold text-slate-900 leading-snug">
            {specification.quickFacts.officialName || exam.name}
          </h3>
          <p className="text-xs font-mono text-slate-400 mt-0.5">{exam.code}</p>
          {specification.quickFacts.description && (
            <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">
              {specification.quickFacts.description}
            </p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2">
          <Stat label="Post" value={exam.post} />
          <Stat label="Duration" value={formatDuration(exam.durationSeconds)} />
          <Stat label="Layout" value={layouts || "—"} mono accent />
        </div>

        {(speedText || passageWords != null || marksText || mode) && (
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-slate-600">
            {speedText && (
              <span className="inline-flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-indigo-600" />
                {speedText}
              </span>
            )}
            {passageWords != null && (
              <span className="inline-flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-indigo-600" />
                {passageWords} words
              </span>
            )}
            {marksText && (
              <span className="inline-flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-indigo-600" />
                {marksText} marks
              </span>
            )}
            {mode && (
              <span className="inline-flex items-center gap-1.5">
                <Clock3 className="w-3.5 h-3.5 text-indigo-600" />
                {mode}
              </span>
            )}
            {meta?.inputMethod && (
              <span className="inline-flex items-center gap-1.5 capitalize">
                <Languages className="w-3.5 h-3.5 text-indigo-600" />
                {cleanLabel(meta.inputMethod)}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate(ROUTES.typingExam(exam._id))}
          className="flex-1 min-w-0 py-2.5 px-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold whitespace-nowrap transition-all"
        >
          Exam Specifications
        </button>

        <button
          type="button"
          onClick={() =>
            navigate(`${ROUTES.typingExam(exam._id)}?tab=passages`)
          }
          className="flex-1 min-w-0 py-2.5 px-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold whitespace-nowrap shadow-sm transition-all flex items-center justify-center gap-1"
        >
          <span>Practice Passages</span>
          <ArrowRight className="w-3 h-3 shrink-0" />
        </button>
      </div>
    </div>
  );
}

// Same size as the real cards, so the page does not jump when data arrives.
function ExamCardSkeletons() {
  return (
    <div
      className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading examinations"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="flex animate-pulse flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex gap-2">
            <div className="h-6 w-16 rounded-lg bg-slate-100" />
            <div className="h-6 w-24 rounded-lg bg-slate-100" />
          </div>
          <div className="space-y-2">
            <div className="h-5 w-3/4 rounded bg-slate-100" />
            <div className="h-3 w-1/3 rounded bg-slate-100" />
            <div className="h-3 w-full rounded bg-slate-100" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="h-12 rounded-xl bg-slate-100" />
            <div className="h-12 rounded-xl bg-slate-100" />
            <div className="h-12 rounded-xl bg-slate-100" />
          </div>
          <div className="flex gap-3 border-t border-slate-100 pt-3">
            <div className="h-10 flex-1 rounded-xl bg-slate-100" />
            <div className="h-10 flex-1 rounded-xl bg-slate-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Stat({
  label,
  value,
  mono = false,
  accent = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 min-w-0">
      <span className="block text-xs font-bold uppercase text-slate-400">
        {label}
      </span>
      <span
        className={`text-xs font-bold truncate block ${
          mono ? "font-mono" : ""
        } ${accent ? "text-indigo-600" : "text-slate-800"}`}
        title={value}
      >
        {value}
      </span>
    </div>
  );
}
