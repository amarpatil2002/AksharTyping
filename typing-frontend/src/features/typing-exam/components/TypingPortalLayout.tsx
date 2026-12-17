import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ROUTES } from "../../../app/config/routes";
import { getAccessToken } from "../../../shared/api/axios";

export type PortalTab = "exams" | "specs" | "passages";

export interface PortalExamContext {
  authority: string;
  name: string;
  code: string;
  language: string;
  layout: string;
}

interface Props {
  activeTab: PortalTab;
  // Set on the exam details page; unlocks the Specifications / Passages tabs.
  examId?: string;
  context?: PortalExamContext | null;
  children: ReactNode;
}

const TAB_ACTIVE =
  "whitespace-nowrap px-3.5 py-1.5 rounded-lg text-sm font-bold bg-white text-indigo-600 shadow-sm transition-all flex items-center gap-1.5";
const TAB_IDLE =
  "whitespace-nowrap px-3.5 py-1.5 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 transition-all flex items-center gap-1.5";
const TAB_DISABLED =
  "whitespace-nowrap px-3.5 py-1.5 rounded-lg text-sm font-semibold text-slate-400 cursor-not-allowed flex items-center gap-1.5";

// No header here: the app already renders its own navbar above this page.
// This layout only adds the exam context banner and the 1-2-3 step tabs.
export function TypingPortalLayout({
  activeTab,
  examId,
  context,
  children,
}: Props) {
  const navigate = useNavigate();
  const isAuthenticated = Boolean(getAccessToken());

  const tabs: Array<{ id: PortalTab; label: string; to: string | null }> = [
    { id: "exams", label: "1. All Exams", to: ROUTES.typingExams },
    {
      id: "specs",
      label: "2. Exam Specifications",
      to: examId ? ROUTES.typingExam(examId) : null,
    },
    {
      id: "passages",
      label: "3. Practice Passages",
      to: examId ? `${ROUTES.typingExam(examId)}?tab=passages` : null,
    },
  ];

  return (
    <div className="min-h-full flex flex-col antialiased bg-slate-50 text-slate-900 selection:bg-indigo-100 selection:text-indigo-900">
      {/* ---------------- Active exam banner ---------------- */}
      {context && (
        <div className="bg-slate-900 text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="px-2.5 py-0.5 rounded-md text-xs font-bold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                {context.authority}
              </span>
              <span className="text-sm font-bold text-white truncate max-w-md">
                {context.name}
              </span>
              <span className="hidden lg:inline-block font-mono text-xs text-slate-400 bg-slate-800 px-2 py-0.5 rounded">
                {context.code}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 capitalize">
                {context.language}
              </span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono">
                {context.layout}
              </span>
              <Link
                to={ROUTES.typingExams}
                className="ml-2 text-indigo-300 hover:text-white font-semibold underline underline-offset-2"
              >
                Switch Exam
              </Link>
            </div>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {children}
      </main>
    </div>
  );
}
