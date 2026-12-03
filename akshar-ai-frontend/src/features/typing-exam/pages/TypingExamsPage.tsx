import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  Search,
  Target,
  Trophy,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";

import { ROUTES } from "../../../app/config/routes";

type Exam = {
  id: string;
  name: string;
  post: string;
  authority: string;
  language: string;
  examType: "WORD" | "CHARACTER" | "HYBRID";
  durationMinutes: number;
  targetSpeed: number | null;
  targetUnit: "WPM" | "CPM" | null;
  guestPassages: number;
  description: string;
  status: "available" | "coming-soon";
};

const exams: Exam[] = [
  {
    id: "mpsc-group-c-clerk-typist-english",
    name: "MPSC Group C",
    post: "Clerk-Typist",
    authority: "Maharashtra Public Service Commission",
    language: "English",
    examType: "WORD",
    durationMinutes: 10,
    targetSpeed: 40,
    targetUnit: "WPM",
    guestPassages: 1,
    description:
      "Practice the English typing pattern used for MPSC Clerk-Typist preparation.",
    status: "available",
  },
  {
    id: "bhc-clerk-english",
    name: "Bombay High Court",
    post: "Clerk",
    authority: "Bombay High Court",
    language: "English",
    examType: "WORD",
    durationMinutes: 10,
    targetSpeed: null,
    targetUnit: null,
    guestPassages: 1,
    description:
      "Practice an exam-style English typing passage with exam-specific evaluation.",
    status: "available",
  },
  {
    id: "rssb-ldc-ja",
    name: "RSSB LDC / JA",
    post: "Lower Division Clerk / Junior Assistant",
    authority: "Rajasthan Staff Selection Board",
    language: "Hindi",
    examType: "HYBRID",
    durationMinutes: 10,
    targetSpeed: null,
    targetUnit: null,
    guestPassages: 1,
    description:
      "Explore the typing practice pattern for Rajasthan LDC and Junior Assistant preparation.",
    status: "available",
  },
];

const filters = [
  "All",
  "English",
  "Hindi",
  "WORD",
  "CHARACTER",
  "HYBRID",
] as const;

type Filter = (typeof filters)[number];

export function TypingExamsPage() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("All");

  const filteredExams = useMemo(() => {
    const query = search.trim().toLowerCase();

    return exams.filter((exam) => {
      const matchesSearch =
        !query ||
        exam.name.toLowerCase().includes(query) ||
        exam.post.toLowerCase().includes(query) ||
        exam.authority.toLowerCase().includes(query) ||
        exam.language.toLowerCase().includes(query);

      const matchesFilter =
        filter === "All" ||
        exam.language === filter ||
        exam.examType === filter;

      return matchesSearch && matchesFilter;
    });
  }, [search, filter]);

  return (
    <main className="min-h-screen bg-[#f8fafc]">
      {/* Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-14 sm:px-6 lg:px-8 lg:pb-16 lg:pt-16">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em] text-blue-700">
              <Target className="h-3.5 w-3.5" />
              Typing exams
            </div>

            <h1 className="mt-5 text-4xl font-black tracking-[-0.045em] text-slate-950 sm:text-5xl">
              Find your typing exam.
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-500 sm:text-base">
              Explore exam-specific typing patterns, understand the rules, and
              start practicing with Akshar AI.
            </p>

            <div className="mx-auto mt-7 flex max-w-xl items-center rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
              <Search className="ml-3 h-5 w-5 shrink-0 text-slate-400" />

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search exam, post or authority..."
                className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex justify-center gap-2 overflow-x-auto pb-1">
            {filters.map((item) => {
              const active = filter === item;

              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFilter(item)}
                  className={[
                    "shrink-0 rounded-full px-4 py-2 text-xs font-black transition",
                    active
                      ? "bg-slate-950 text-white"
                      : "border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-950",
                  ].join(" ")}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Exams */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.16em] text-blue-600">
                Available exams
              </p>

              <h2 className="mt-1 text-xl font-black tracking-[-0.02em] text-slate-950">
                Choose where you want to practice
              </h2>
            </div>

            <span className="hidden rounded-full bg-slate-100 px-3 py-1.5 text-[10px] font-black text-slate-500 sm:block">
              {filteredExams.length}{" "}
              {filteredExams.length === 1 ? "exam" : "exams"}
            </span>
          </div>

          {filteredExams.length > 0 ? (
            <div className="grid gap-4">
              {filteredExams.map((exam) => (
                <ExamCard key={exam.id} exam={exam} />
              ))}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Search className="h-5 w-5" />
              </div>

              <h3 className="mt-4 text-base font-black text-slate-900">
                No exams found
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Try another exam name, post, authority or language.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Public practice explanation */}
      <section className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-slate-950 px-6 py-8 text-center sm:px-10 sm:py-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white">
              <Trophy className="h-5 w-5" />
            </div>

            <h2 className="mt-4 text-2xl font-black tracking-[-0.03em] text-white">
              Try before you commit.
            </h2>

            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-400">
              You can explore an exam and try its first typing passage before
              creating an account. Sign in when you are ready to continue with
              the full practice experience.
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2 text-[10px] font-black uppercase tracking-wider text-slate-300">
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
                Browse freely
              </span>

              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
                Try first passage
              </span>

              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
                Continue after login
              </span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function ExamCard({ exam }: { exam: Exam }) {
  const isAvailable = exam.status === "available";

  return (
    <article className="group rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_18px_50px_rgba(15,23,42,0.08)] sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
        {/* Main */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-blue-700">
              {exam.language}
            </span>

            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-slate-500">
              {exam.examType}
            </span>

            {isAvailable && (
              <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Practice available
              </span>
            )}
          </div>

          <h3 className="mt-3 text-xl font-black tracking-[-0.025em] text-slate-950">
            {exam.name}
          </h3>

          <p className="mt-1 text-sm font-bold text-slate-500">{exam.post}</p>

          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500">
            {exam.description}
          </p>

          <p className="mt-2 text-xs font-semibold text-slate-400">
            {exam.authority}
          </p>
        </div>

        {/* Details */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:w-[360px]">
          <InfoItem
            icon={Clock3}
            label="Duration"
            value={`${exam.durationMinutes} min`}
          />

          <InfoItem
            icon={Target}
            label="Target"
            value={
              exam.targetSpeed && exam.targetUnit
                ? `${exam.targetSpeed} ${exam.targetUnit}`
                : "Exam specific"
            }
          />

          <InfoItem
            icon={FileText}
            label="Guest access"
            value={`${exam.guestPassages} passage`}
          />
        </div>

        {/* Action */}
        <div className="lg:w-[150px] lg:shrink-0">
          {isAvailable ? (
            <Link
              to={`${ROUTES.typingExam(exam.id)}`}
              className="group/button flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-3.5 text-xs font-black text-white shadow-lg shadow-blue-600/15 transition hover:bg-blue-700"
            >
              View exam
              <ArrowRight className="h-4 w-4 transition group-hover/button:translate-x-0.5" />
            </Link>
          ) : (
            <span className="flex w-full items-center justify-center rounded-2xl bg-slate-100 px-4 py-3.5 text-xs font-black text-slate-400">
              Coming soon
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

function InfoItem({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock3;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
      <Icon className="h-4 w-4 text-slate-400" />

      <p className="mt-2 text-[9px] font-black uppercase tracking-wider text-slate-400">
        {label}
      </p>

      <p className="mt-0.5 text-xs font-black text-slate-800">{value}</p>
    </div>
  );
}
