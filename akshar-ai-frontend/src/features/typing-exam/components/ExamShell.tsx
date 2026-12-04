import { Link } from "react-router-dom";
import { ArrowLeft, GraduationCap } from "lucide-react";

export function ExamShell({
  children,
  backTo,
  backLabel = "Back",
}: {
  children: React.ReactNode;
  backTo?: string;
  backLabel?: string;
}) {
  return (
    <div className="min-h-screen bg-[#f6f7fb] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/typing-exams" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <GraduationCap className="h-5 w-5" />
            </span>
            <span className="text-lg font-black tracking-tight">
              Akshar <span className="text-violet-600">AI</span>
            </span>
          </Link>
          {backTo && (
            <Link
              to={backTo}
              className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-violet-700"
            >
              <ArrowLeft className="h-4 w-4" />
              {backLabel}
            </Link>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        {children}
      </main>
    </div>
  );
}
