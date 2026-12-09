import { BarChart3, CheckCircle2, Target, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import { ROUTES } from "../../../app/config/routes";

export function ResultsPage() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold text-slate-500">Results & Reports</p>
      <h1 className="mt-1 text-2xl font-black text-slate-950">
        Your typing performance
      </h1>
      <p className="mt-1 text-xs text-slate-500">
        Track speed, accuracy and improvement across your attempts.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric icon={<Trophy />} value="—" label="Best WPM" />
        <Metric icon={<Target />} value="—" label="Best accuracy" />
        <Metric icon={<BarChart3 />} value="0" label="Tests completed" />
        <Metric icon={<CheckCircle2 />} value="—" label="Qualified tests" />
      </div>
      <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-slate-950">
              Performance chart
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Your trend will appear after your first completed test.
            </p>
          </div>
          <BarChart3 className="h-5 w-5 text-blue-600" />
        </div>
        <div className="mt-5 flex h-56 items-center justify-center rounded-xl bg-slate-50">
          <p className="text-xs font-bold text-slate-400">
            No performance data yet
          </p>
        </div>
      </div>
      <Link
        to={ROUTES.typingExams}
        className="mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-black text-white hover:bg-blue-700"
      >
        Take a test
      </Link>
    </div>
  );
}
function Metric({
  icon,
  value,
  label,
}: {
  icon: React.ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        {icon}
      </span>
      <p className="mt-3 text-lg font-black text-slate-950">{value}</p>
      <p className="mt-1 text-[10px] font-bold text-slate-500">{label}</p>
    </div>
  );
}
