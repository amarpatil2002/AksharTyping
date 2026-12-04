import { ArrowUpRight, Clock3, Languages } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "../../../app/config/routes";
import type { TypingExam } from "../types/typingExam.types";
import { formatDuration, formatLanguage, formatScope } from "../utils/format";

export function ExamCard({ exam }: { exam: TypingExam }) {
  const navigate = useNavigate();

  return (
    <article className="group rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-xs font-black text-blue-700">
          {exam.authority?.slice(0, 4).toUpperCase() || "EXAM"}
        </span>

        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
          {exam.status}
        </span>
      </div>

      <h3 className="mt-3 min-h-10 text-base font-extrabold leading-5 text-slate-900">
        {exam.name}
      </h3>

      <p className="mt-1 text-xs font-medium text-slate-500">
        {exam.authority} · {exam.post}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">
          {formatScope(exam.scope)}
        </span>

        {exam.state && exam.state !== "ALL_INDIA" && (
          <span className="rounded-md bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700">
            {exam.state}
          </span>
        )}

        <span className="rounded-md bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700">
          {exam.examType}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <Languages className="h-3.5 w-3.5 text-blue-600" />
          {formatLanguage(exam.language)}
        </span>

        <span className="inline-flex items-center gap-1.5">
          <Clock3 className="h-3.5 w-3.5 text-blue-600" />
          {formatDuration(exam.durationSeconds)}
        </span>
      </div>

      <button
        type="button"
        onClick={() => navigate(ROUTES.typingExam(exam._id))}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
      >
        View Details
        <ArrowUpRight className="h-4 w-4" />
      </button>
    </article>
  );
}
