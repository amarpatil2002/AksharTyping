import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Clock3,
  Target,
  Trophy,
} from "lucide-react";
import { Link } from "react-router-dom";

import { ROUTES } from "../../../app/config/routes";
import { useAuth } from "../../auth/context/useAuth";

export function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-slate-500">Dashboard</p>

          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950">
            Good to see you, {user?.name?.split(" ")[0] ?? "Student"}.
          </h1>

          <p className="mt-1 text-xs text-slate-500">
            Keep your practice consistent and make each attempt count.
          </p>
        </div>

        <Link
          to={ROUTES.typingExams}
          className="mt-3 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-black text-white hover:bg-blue-700 sm:mt-0"
        >
          Start a test
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={<BookOpen />}
          value="4"
          label="Available exams"
          tone="blue"
        />

        <Stat
          icon={<Clock3 />}
          value="10 min"
          label="Typical test duration"
          tone="violet"
        />

        <Stat
          icon={<Target />}
          value="95%"
          label="Target accuracy"
          tone="emerald"
        />

        <Stat
          icon={<BarChart3 />}
          value="0"
          label="Completed attempts"
          tone="amber"
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_.7fr]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-blue-600">
                Continue practice
              </p>

              <h2 className="mt-1 text-lg font-black text-slate-950">
                Build your exam routine
              </h2>
            </div>

            <Trophy className="h-5 w-5 text-amber-500" />
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-[1fr_280px] md:items-center">
            <div>
              <p className="text-sm leading-6 text-slate-500">
                Choose an exam, complete a timed passage and review your
                performance. Your future result analytics will live here as your
                attempt history grows.
              </p>

              <Link
                to={ROUTES.typingExams}
                className="mt-5 inline-flex items-center gap-2 text-xs font-black text-blue-600 hover:text-blue-700"
              >
                Browse all exams
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <img
              src="/images/exam-practice.svg"
              alt="Exam practice illustration"
              className="w-full"
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
            Your activity
          </p>

          <h2 className="mt-1 text-lg font-black text-slate-950">
            Performance snapshot
          </h2>

          <div className="mt-5 space-y-3">
            <Activity label="Tests completed" value="0" />

            <Activity label="Best WPM" value="—" />

            <Activity label="Best accuracy" value="—" />

            <Activity label="Practice streak" value="0 days" />
          </div>

          <Link
            to={ROUTES.results}
            className="mt-5 inline-flex w-full items-center justify-center rounded-xl border border-slate-200 py-2.5 text-xs font-black text-slate-700 hover:border-blue-200 hover:text-blue-600"
          >
            View reports
          </Link>
        </section>
      </div>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <BarChart3 className="h-4 w-4" />
          </span>

          <div>
            <h2 className="text-sm font-black text-slate-950">
              How to use your dashboard
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Start with an exam, then use attempts and reports to identify
              where you can improve.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({
  icon,
  value,
  label,
  tone,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
  tone: "blue" | "violet" | "emerald" | "amber";
}) {
  const tones = {
    blue: "bg-blue-50 text-blue-600",
    violet: "bg-violet-50 text-violet-600",
    emerald: "bg-emerald-50 text-emerald-600",
    amber: "bg-amber-50 text-amber-600",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-xl ${tones[tone]}`}
      >
        {icon}
      </span>

      <p className="mt-4 text-[10px] font-black uppercase tracking-wider text-slate-400">
        {label}
      </p>

      <p className="mt-1 text-xl font-black text-slate-950">{value}</p>
    </div>
  );
}

function Activity({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
      <span className="text-xs font-semibold text-slate-500">{label}</span>

      <span className="text-xs font-black text-slate-900">{value}</span>
    </div>
  );
}
