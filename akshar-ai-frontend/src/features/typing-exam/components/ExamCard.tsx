import { ArrowUpRight, Clock3, Languages } from "lucide-react";
import { Link } from "react-router-dom";
import type { TypingExam } from "../types/typingExam.types";
import { formatDuration, formatLanguage, formatScope } from "../utils/format";

export function ExamCard({ exam }: { exam: TypingExam }) {
  return (
    <article className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-violet-200 hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-50 text-sm font-black text-violet-700">
          {exam.authority?.slice(0, 4).toUpperCase() || "EXAM"}
        </span>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700">
          {exam.status}
        </span>
      </div>

      <h3 className="mt-5 min-h-12 text-base font-extrabold leading-6 text-slate-950">
        {exam.name}
      </h3>
      <p className="mt-1 text-xs font-semibold text-slate-500">
        {exam.authority} · {exam.post}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">
          {formatScope(exam.scope)}
        </span>
        {exam.state && exam.state !== "ALL_INDIA" && (
          <span className="rounded-md bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">
            {exam.state}
          </span>
        )}
        <span className="rounded-md bg-violet-50 px-2 py-1 text-[10px] font-bold text-violet-700">
          {exam.examType}
        </span>
      </div>

      <div className="mt-5 flex items-center gap-4 border-t border-slate-100 pt-4 text-xs font-bold text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Languages className="h-3.5 w-3.5 text-violet-600" />
          {formatLanguage(exam.language)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Clock3 className="h-3.5 w-3.5 text-violet-600" />
          {formatDuration(exam.durationSeconds)}
        </span>
      </div>

      <Link
        to={`/typing-exams/${encodeURIComponent(exam._id)}`}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-xs font-extrabold text-white transition hover:bg-violet-700"
      >
        View Details <ArrowUpRight className="h-4 w-4" />
      </Link>
    </article>
  );
}
