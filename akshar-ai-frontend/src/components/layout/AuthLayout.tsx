import { Keyboard, ShieldCheck, TimerReset } from "lucide-react";
import type { PropsWithChildren } from "react";
import { Link } from "react-router-dom";

export function AuthLayout({ children }: PropsWithChildren) {
  return (
    <main className="auth-shell flex min-h-screen">
      <section className="hidden w-[46%] flex-col justify-between bg-slate-950 p-10 text-white lg:flex">
        <div>
          <Link to="/" className="inline-flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600">
              <Keyboard className="h-5 w-5" />
            </div>
            <span className="text-xl font-black tracking-tight">Akshar AI</span>
          </Link>

          <div className="mt-24 max-w-lg">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-400">
              Government Exam Typing Platform
            </p>
            <h1 className="mt-5 text-5xl font-black leading-[1.05] tracking-tight">
              Practice with precision. Perform with confidence.
            </h1>
            <p className="mt-6 text-lg leading-8 text-slate-400">
              Prepare for Indian government typing examinations with
              exam-specific rules, accurate evaluation, and performance
              insights.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          <Feature icon={<TimerReset />} title="Timed Tests" />
          <Feature icon={<ShieldCheck />} title="Exam Rules" />
          <Feature icon={<Keyboard />} title="Typing Analytics" />
        </div>
      </section>

      <section className="flex w-full items-center justify-center px-5 py-10 lg:w-[54%]">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Keyboard className="h-5 w-5" />
            </div>
            <span className="text-xl font-black text-slate-950">Akshar AI</span>
          </div>
          {children}
          <p className="mt-8 text-center text-xs text-slate-400">
            © {new Date().getFullYear()} Akshar AI. Built for focused exam
            preparation.
          </p>
        </div>
      </section>
    </main>
  );
}

function Feature({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-blue-300">
        {icon}
      </div>
      <p className="text-sm font-semibold text-slate-200">{title}</p>
    </div>
  );
}
