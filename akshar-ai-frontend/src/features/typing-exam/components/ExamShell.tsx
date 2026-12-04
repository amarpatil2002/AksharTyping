import { Link } from "react-router-dom";
import { ArrowLeft, GraduationCap } from "lucide-react";
import type { ReactNode } from "react";

export function ExamShell({
  children,
  backTo,
  backLabel = "Back",
}: {
  children: ReactNode;
  backTo?: string;
  backLabel?: string;
}) {
  return (
    <div className="min-h-screen bg-[#f6f9ff] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/typing-exams" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <GraduationCap className="h-[18px] w-[18px]" />
            </span>

            <span className="text-base font-black tracking-tight text-slate-900">
              Akshar <span className="text-blue-600">AI</span>
            </span>
          </Link>

          {backTo && (
            <Link
              to={backTo}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
            >
              <ArrowLeft className="h-4 w-4" />
              {backLabel}
            </Link>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        {children}
      </main>
    </div>
  );
}
