import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileText,
  GraduationCap,
  Keyboard,
  Languages,
  LockKeyhole,
  Play,
  RotateCcw,
  ShieldCheck,
  Target,
  Timer,
  Trophy,
  Users,
  Zap,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { useAsyncData } from "../../typing-exam/hooks/useAsyncData";
import { typingExamApi } from "../../typing-exam/services/typingExamApi";
import type { TypingExam } from "../../typing-exam/types/typingExam.types";
import { formatLanguage, formatScope } from "../../typing-exam/utils/format";

// ==================================================
// STATIC CONTENT
// Figures below are indicative and based on commonly published exam
// notifications. Always confirm against the latest official notice.
// ==================================================

const SANDBOX_PASSAGE =
  "Government offices depend on accurate records and timely communication. The efficient use of technology has made the process faster and more transparent for every citizen.";

const boards: {
  name: string;
  region: string;
  q: string;
  posts: string;
  languages: string;
  speed: string;
  format: string;
}[] = [
  {
    name: "SSC",
    region: "Central",
    q: "SSC",
    posts: "CHSL – LDC / JSA, DEO",
    languages: "English · Hindi",
    speed: "35 WPM Eng · 30 WPM Hindi (LDC/JSA)",
    format: "Word-based net speed; DEO uses key depressions",
  },
  {
    name: "MPSC",
    region: "Maharashtra",
    q: "MPSC",
    posts: "Group C – Clerk-Typist",
    languages: "Marathi · English",
    speed: "40 WPM Eng · 30 WPM Marathi",
    format: "Qualifying skill test with error-percentage limit",
  },
  {
    name: "Bombay HC",
    region: "Maharashtra",
    q: "Bombay",
    posts: "Junior Clerk",
    languages: "Marathi · English",
    speed: "See official notification",
    format: "Typing skill test after written exam",
  },
  {
    name: "RSSB",
    region: "Rajasthan",
    q: "RSSB",
    posts: "Junior Assistant, LDC Gr. II",
    languages: "Hindi · English",
    speed: "See official notification",
    format: "Computer typing test, Hindi (Mangal / Kruti Dev) & English",
  },
];

const formats = [
  {
    icon: FileText,
    title: "Word-based (WPM)",
    description:
      "Every 5 keystrokes count as one word. Net speed = gross words minus errors, divided by time.",
    example: "35 WPM in 10 min = 350 net words",
  },
  {
    icon: Keyboard,
    title: "Key depression (KDPH)",
    description:
      "Counts every key pressed per hour, used for data-entry style tests with a fixed duration.",
    example: "8,000 KDPH ≈ 133 keys / minute",
  },
  {
    icon: Target,
    title: "Hybrid / qualifying",
    description:
      "Speed and accuracy are both checked. You must clear the speed target and stay under the error limit.",
    example: "40 WPM and ≤ 7% errors",
  },
];

const layouts = [
  { name: "QWERTY", script: "English", note: "Standard English layout" },
  {
    name: "Inscript",
    script: "Hindi · Marathi",
    note: "Official Indian standard layout",
  },
  {
    name: "Remington Gail",
    script: "Hindi · Marathi",
    note: "Traditional typewriter layout",
  },
  {
    name: "Remington CBI",
    script: "Hindi",
    note: "Widely used in Rajasthan tests",
  },
  {
    name: "Kruti Dev / DevLys",
    script: "Hindi",
    note: "Font-based Hindi typing",
  },
];

const examRules = [
  {
    icon: Timer,
    title: "Fixed time window",
    text: "The timer starts with your first keystroke and cannot be paused.",
  },
  {
    icon: AlertTriangle,
    title: "Error limits matter",
    text: "Most qualifying tests cap errors as a percentage of the passage.",
  },
  {
    icon: Keyboard,
    title: "Backspace & shortcuts",
    text: "Some exams restrict backspace, copy-paste and cursor movement.",
  },
  {
    icon: Clock3,
    title: "Compensatory time",
    text: "Eligible candidates may receive extra time under official rules.",
  },
];

const features = [
  {
    icon: Zap,
    title: "Exam-specific practice",
    description:
      "Passages and rules matched to your selected government examination.",
    color: "bg-blue-50 text-blue-600 border-blue-100",
  },
  {
    icon: BookOpen,
    title: "Multiple typing types",
    description:
      "Practice word-based, character-based and hybrid typing tests.",
    color: "bg-sky-50 text-sky-600 border-sky-100",
  },
  {
    icon: Languages,
    title: "English, Hindi & Marathi",
    description: "Practice in the script and keyboard layout your exam uses.",
    color: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
  {
    icon: BarChart3,
    title: "Detailed result analysis",
    description: "Review speed, accuracy and mistakes after every attempt.",
    color: "bg-amber-50 text-amber-600 border-amber-100",
  },
];

const steps = [
  {
    number: "01",
    icon: GraduationCap,
    title: "Choose examination",
    description: "Find the government typing exam you are preparing for.",
  },
  {
    number: "02",
    icon: FileText,
    title: "Read the specification",
    description: "Check speed target, error limit, marks and rules.",
  },
  {
    number: "03",
    icon: BookOpen,
    title: "Take the test",
    description: "Type the passage within the examination time limit.",
  },
  {
    number: "04",
    icon: BarChart3,
    title: "Review result",
    description: "Understand your speed, accuracy and mistakes.",
  },
];

const faqs = [
  {
    question: "Can I use Akshar AI without registration?",
    answer:
      "Yes. You can browse examinations and view their details without an account. You can also attempt passages that are enabled for guest access.",
  },
  {
    question: "Can I take a free typing demo?",
    answer:
      "Yes. Select an examination and choose an available demo passage that supports guest access.",
  },
  {
    question: "Which examinations are available?",
    answer:
      "The catalogue shows the active examinations currently on Akshar AI, loaded live from the platform.",
  },
  {
    question: "How are speed and accuracy calculated?",
    answer:
      "Calculations follow each exam's configured rules. Where official rules are not verified, treat results as practice estimates rather than official scores.",
  },
  {
    question: "Why should I create an account?",
    answer:
      "Registered users can open protected practice passages, save attempts and review their history.",
  },
];

// ==================================================
// LANDING PAGE
// ==================================================

export function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const { data, loading, error } = useAsyncData(
    () => typingExamApi.getTypingExams(),
    [],
  );

  const exams = useMemo(() => data ?? [], [data]);
  const languages = useMemo(
    () => new Set(exams.map((e) => e.language).filter(Boolean)),
    [exams],
  );
  const centralExams = useMemo(
    () => exams.filter((e) => e.scope === "CENTRAL").length,
    [exams],
  );
  const stateExams = useMemo(
    () => exams.filter((e) => e.scope === "STATE").length,
    [exams],
  );
  const featuredExams = useMemo(() => exams.slice(0, 4), [exams]);

  return (
    <div className="min-h-screen overflow-hidden bg-[#f6f9ff] text-slate-900">
      <main>
        {/* ================= HERO ================= */}
        <section className="relative isolate overflow-hidden bg-[#071b3d] text-white">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_18%_70%,rgba(37,99,235,0.35),transparent_42%),radial-gradient(ellipse_at_88%_48%,rgba(14,116,204,0.25),transparent_38%),linear-gradient(120deg,#061638_0%,#08265b_55%,#071b3d_100%)]" />
          <div className="pointer-events-none absolute -left-24 top-32 -z-10 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />

          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-24 pt-14 sm:px-6 sm:pt-20 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:pb-28 lg:pt-24">
            <div className="relative z-10">
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-300/25 bg-white/10 px-3.5 py-2 text-[10px] font-extrabold tracking-wide text-blue-100 shadow-lg backdrop-blur">
                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                INDIA'S TYPING EXAM PREPARATION PLATFORM
              </span>

              <h1 className="mt-6 max-w-2xl text-[2.55rem] font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.65rem]">
                Prepare for Your
                <br />
                Typing Exam with
                <br />
                <span className="bg-gradient-to-r from-sky-300 via-blue-300 to-cyan-200 bg-clip-text text-transparent">
                  Confidence.
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-sm leading-7 text-blue-100/85 sm:text-base">
                Practice real examination-style passages, improve your typing
                speed and accuracy, and understand your performance. Try the
                live sandbox on the right, right now.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Link
                  to={ROUTES.typingExams}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-extrabold text-white shadow-lg shadow-blue-950/30 transition hover:-translate-y-0.5 hover:bg-blue-500"
                >
                  Explore Exams
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to={ROUTES.typingExams}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/35 bg-white/5 px-6 text-sm font-extrabold text-white transition hover:bg-white/10"
                >
                  <Play className="h-4 w-4" />
                  Try Free Demo
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-[11px] font-semibold text-blue-100/90">
                {[
                  "Exam-specific practice",
                  "Realistic test interface",
                  "Detailed analysis",
                ].map((item) => (
                  <span key={item} className="inline-flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <LiveSandbox />
          </div>
        </section>

        {/* ================= STATS ================= */}
        <section className="relative z-10 -mt-8 px-5 sm:px-6 lg:px-8">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-3 py-4 shadow-[0_16px_45px_rgba(15,40,90,0.10)] sm:grid-cols-4 sm:divide-y-0 sm:px-5 lg:grid-cols-5">
            <StatItem
              icon={<GraduationCap className="h-7 w-7" />}
              value={loading ? "…" : String(exams.length)}
              label="Active examinations"
            />
            <StatItem
              icon={<FileText className="h-7 w-7" />}
              value={loading ? "…" : String(centralExams + stateExams)}
              label="Exam listings"
            />
            <StatItem
              icon={<Languages className="h-7 w-7" />}
              value={loading ? "…" : String(languages.size)}
              label="Languages"
            />
            <StatItem
              icon={<BarChart3 className="h-7 w-7" />}
              value="3"
              label="Typing formats"
              sublabel="Word · Key depression · Hybrid"
            />
            <StatItem
              icon={<Users className="h-7 w-7" />}
              value="Free"
              label="Demo access"
              last
            />
          </div>
        </section>

        {/* ================= EXAM CATALOGUE (live) ================= */}
        <section id="exams" className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <SectionHeading
                eyebrow="EXPLORE EXAMINATIONS"
                title="Find Your Typing Examination"
                description="Explore active government typing examinations and view the requirements before you start practising."
              />
              <Link
                to={ROUTES.typingExams}
                className="inline-flex shrink-0 items-center gap-2 text-xs font-extrabold text-blue-700 transition hover:text-blue-900"
              >
                View All Examinations
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <CatalogueStat
                label="Total examinations"
                value={loading ? "…" : exams.length}
              />
              <CatalogueStat
                label="Central examinations"
                value={loading ? "…" : centralExams}
              />
              <CatalogueStat
                label="State examinations"
                value={loading ? "…" : stateExams}
              />
              <CatalogueStat
                label="Available languages"
                value={loading ? "…" : languages.size}
              />
            </div>

            {loading && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="h-8 w-14 rounded-lg bg-slate-100" />
                    <div className="mt-5 h-4 w-3/4 rounded bg-slate-100" />
                    <div className="mt-3 h-3 w-1/2 rounded bg-slate-100" />
                    <div className="mt-7 h-9 rounded-lg bg-slate-100" />
                  </div>
                ))}
              </div>
            )}

            {!loading && error && (
              <div className="mt-6 rounded-2xl border border-rose-200 bg-white p-8 text-center">
                <p className="text-sm font-bold text-rose-700">
                  Unable to load examinations right now.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  You can still open the full examination catalogue.
                </p>
                <Link
                  to={ROUTES.typingExams}
                  className="mt-4 inline-flex rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  Open Examination Catalogue
                </Link>
              </div>
            )}

            {!loading && !error && exams.length === 0 && (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <GraduationCap className="mx-auto h-9 w-9 text-blue-600" />
                <h3 className="mt-3 text-sm font-black text-slate-900">
                  No active examinations available
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Please check the catalogue again later.
                </p>
              </div>
            )}

            {!loading && !error && featuredExams.length > 0 && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {featuredExams.map((exam) => (
                  <ExamCard key={exam._id} exam={exam} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ================= EXAM BOARDS (static) ================= */}
        <section id="boards" className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="EXAM BOARDS"
              title="Typing Requirements at a Glance"
              description="A quick comparison of what popular recruiting bodies ask for. Open an exam for its full specification."
            />

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {boards.map((b) => (
                <article
                  key={b.name}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 min-w-11 items-center justify-center rounded-xl bg-blue-600 px-2 text-xs font-black text-white">
                        {b.name.slice(0, 4).toUpperCase()}
                      </span>
                      <div>
                        <h3 className="text-sm font-black text-slate-950">
                          {b.name}
                        </h3>
                        <p className="text-[11px] font-semibold text-slate-500">
                          {b.posts}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
                      {b.region}
                    </span>
                  </div>

                  <dl className="mt-4 grid gap-2 text-[11px] sm:grid-cols-[110px_1fr]">
                    <dt className="font-bold text-slate-400">Languages</dt>
                    <dd className="font-semibold text-slate-700">
                      {b.languages}
                    </dd>
                    <dt className="font-bold text-slate-400">Speed</dt>
                    <dd className="font-semibold text-slate-700">{b.speed}</dd>
                    <dt className="font-bold text-slate-400">Format</dt>
                    <dd className="font-semibold text-slate-700">{b.format}</dd>
                  </dl>

                  <Link
                    to={`${ROUTES.typingExams}?q=${encodeURIComponent(b.q)}`}
                    className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-blue-700 hover:text-blue-900"
                  >
                    View {b.name} exams <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </article>
              ))}
            </div>

            <p className="mt-4 text-[11px] text-slate-500">
              Figures are indicative and can change with each notification.
              Always confirm with the official recruitment notice.
            </p>
          </div>
        </section>

        {/* ================= SCORING CALCULATOR ================= */}
        <section id="calculator" className="py-16 sm:py-20">
          <div className="mx-auto grid max-w-7xl items-start gap-8 px-5 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:px-8">
            <div>
              <SectionHeading
                eyebrow="UNDERSTAND SCORING"
                title="Typing Formats & Keyboard Layouts"
                description="Different exams measure typing differently. Know which format you face and which layout to practise on."
              />

              <div className="mt-6 space-y-3">
                {formats.map((f) => {
                  const Icon = f.icon;
                  return (
                    <div
                      key={f.title}
                      className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="text-sm font-black text-slate-950">
                          {f.title}
                        </h3>
                        <p className="mt-1 text-[11px] leading-5 text-slate-600">
                          {f.description}
                        </p>
                        <p className="mt-1.5 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {f.example}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-5">
              <ScoreCalculator />

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
                  <Keyboard className="h-4 w-4 text-blue-600" />
                  Supported keyboard layouts
                </h3>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {layouts.map((l) => (
                    <div
                      key={l.name}
                      className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5"
                    >
                      <p className="text-xs font-black text-slate-900">
                        {l.name}
                        <span className="ml-2 rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-bold text-blue-700">
                          {l.script}
                        </span>
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {l.note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= EXAM-DAY RULES ================= */}
        <section className="bg-[#071b3d] py-14 text-white sm:py-16">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-sky-300">
              EXAM-DAY RULES
            </p>
            <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
              What to Expect in the Real Test
            </h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {examRules.map((r) => {
                const Icon = r.icon;
                return (
                  <div
                    key={r.title}
                    className="rounded-2xl border border-white/10 bg-white/[0.06] p-5"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/20 text-sky-300">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-sm font-black">{r.title}</h3>
                    <p className="mt-2 text-xs leading-6 text-blue-100/70">
                      {r.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= FEATURES ================= */}
        <section id="features" className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="WHY CHOOSE AKSHAR AI?"
              title="Preparation Built Around Your Exam"
              description="A focused typing practice platform designed for the requirements of Indian government examinations."
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <article
                    key={f.title}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg"
                  >
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${f.color}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-sm font-black text-slate-950">
                      {f.title}
                    </h3>
                    <p className="mt-2 text-xs leading-6 text-slate-600">
                      {f.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= HOW IT WORKS ================= */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="GET STARTED"
              title="How Akshar AI Works"
              description="Start your typing exam preparation in four simple steps."
            />
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((s, i) => {
                const Icon = s.icon;
                return (
                  <article
                    key={s.number}
                    className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-md"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-xs font-black text-white">
                        {s.number}
                      </span>
                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <Icon className="h-5 w-5" />
                      </span>
                    </div>
                    <h3 className="mt-4 text-sm font-black text-slate-950">
                      {s.title}
                    </h3>
                    <p className="mt-2 text-xs leading-6 text-slate-600">
                      {s.description}
                    </p>
                    {i < steps.length - 1 && (
                      <ArrowRight className="absolute -right-3 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 text-blue-600 lg:block" />
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= GUEST + FAQ ================= */}
        <section className="bg-white py-14 sm:py-16">
          <div className="mx-auto grid max-w-7xl gap-5 px-5 sm:px-6 lg:grid-cols-2 lg:px-8">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Users className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-black text-slate-950">
                    Guest Access vs Registered Account
                  </h2>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Start with a demo or create an account for full practice.
                  </p>
                </div>
              </div>

              <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
                <div className="grid grid-cols-[1.4fr_1fr_1fr] bg-blue-50 px-3 py-3 text-[10px] font-extrabold text-slate-700">
                  <span>Feature</span>
                  <span className="text-center">Guest</span>
                  <span className="text-center">Registered</span>
                </div>
                {(
                  [
                    ["Browse examinations", true, true],
                    ["View exam specifications", true, true],
                    ["Guest-enabled demo tests", true, true],
                    ["Protected practice", false, true],
                    ["Save attempt history", false, true],
                    ["Review saved progress", false, true],
                  ] as [string, boolean, boolean][]
                ).map(([label, guest, registered]) => (
                  <div
                    key={label}
                    className="grid grid-cols-[1.4fr_1fr_1fr] items-center border-t border-slate-100 px-3 py-2.5 text-[10px] font-semibold text-slate-700"
                  >
                    <span>{label}</span>
                    <span className="flex justify-center">
                      {guest ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </span>
                    <span className="flex justify-center">
                      {registered ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-blue-50 p-3">
                <div className="flex items-center gap-2">
                  <LockKeyhole className="h-4 w-4 shrink-0 text-blue-600" />
                  <p className="text-[11px] font-semibold text-slate-700">
                    Create a free account to save your attempts.
                  </p>
                </div>
                <Link
                  to={ROUTES.register}
                  className="shrink-0 text-[11px] font-extrabold text-blue-700 hover:text-blue-900"
                >
                  Register <ArrowRight className="ml-1 inline h-3 w-3" />
                </Link>
              </div>
            </div>

            <div
              id="faq"
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-black text-slate-950">
                    Frequently Asked Questions
                  </h2>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Helpful information before you begin.
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-2">
                {faqs.map((faq, index) => {
                  const isOpen = openFaq === index;
                  return (
                    <div
                      key={faq.question}
                      className="overflow-hidden rounded-xl border border-slate-200"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : index)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left transition hover:bg-blue-50/50"
                      >
                        <span className="text-[11px] font-bold text-slate-800">
                          {faq.question}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-blue-600 transition-transform ${isOpen ? "rotate-180" : ""}`}
                        />
                      </button>
                      {isOpen && (
                        <p className="border-t border-slate-100 px-3.5 py-3 text-[11px] leading-5 text-slate-600">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ================= FINAL CTA ================= */}
        <section className="px-5 py-10 sm:px-6 sm:py-12 lg:px-8">
          <div className="relative mx-auto flex max-w-7xl flex-col items-start gap-6 overflow-hidden rounded-2xl bg-gradient-to-r from-[#123b9a] via-[#1747b9] to-[#123b9a] px-6 py-8 text-white shadow-xl shadow-blue-900/15 sm:px-9 lg:flex-row lg:items-center lg:justify-between">
            <div className="pointer-events-none absolute -right-10 -top-24 h-64 w-64 rounded-full border-[35px] border-white/5" />
            <div className="relative">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-blue-200">
                Your preparation starts here
              </p>
              <h2 className="mt-2 max-w-2xl text-2xl font-black tracking-tight sm:text-3xl">
                Start Your Typing Exam Preparation Today
              </h2>
              <p className="mt-2 max-w-2xl text-xs leading-6 text-blue-100 sm:text-sm">
                Build speed, improve accuracy and prepare with examination-style
                typing practice on Akshar AI.
              </p>
            </div>
            <div className="relative flex shrink-0 flex-wrap gap-3">
              <Link
                to={ROUTES.register}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-500 px-5 text-xs font-extrabold text-white shadow-lg transition hover:bg-blue-400"
              >
                <Users className="h-4 w-4" />
                Register Free
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={ROUTES.typingExams}
                className="inline-flex h-11 items-center rounded-xl border border-white/30 px-5 text-xs font-extrabold text-white transition hover:bg-white/10"
              >
                Explore Exams
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="bg-[#071b3d] text-white">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
            <div>
              <Link
                to={ROUTES.home}
                className="inline-flex items-center gap-2 text-xl font-black tracking-tight"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
                  <BookOpen className="h-4 w-4" />
                </span>
                Akshar <span className="text-sky-400">AI</span>
              </Link>
              <p className="mt-3 max-w-xs text-xs leading-6 text-blue-100/65">
                A dedicated platform for Indian government typing exam
                preparation, realistic practice and result analysis.
              </p>
            </div>

            <FooterColumn
              title="Central exams"
              links={[
                ["SSC CHSL", `${ROUTES.typingExams}?q=SSC`],
                ["SSC Stenographer", `${ROUTES.typingExams}?q=Steno`],
                ["All central", `${ROUTES.typingExams}?scope=CENTRAL`],
              ]}
            />
            <FooterColumn
              title="Maharashtra"
              links={[
                ["MPSC Clerk-Typist", `${ROUTES.typingExams}?q=MPSC`],
                ["Bombay High Court", `${ROUTES.typingExams}?q=Bombay`],
              ]}
            />
            <FooterColumn
              title="Rajasthan"
              links={[
                ["RSSB Junior Assistant", `${ROUTES.typingExams}?q=RSSB`],
                ["All state exams", `${ROUTES.typingExams}?scope=STATE`],
              ]}
            />
            <FooterColumn
              title="Account & help"
              links={[
                ["Log in", ROUTES.login],
                ["Create account", ROUTES.register],
                ["Dashboard", ROUTES.dashboard],
              ]}
            />
          </div>

          <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-5 text-[10px] font-medium text-blue-100/55 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Akshar AI. All rights reserved.</p>
            <p>Practice results are estimates and are not official scores.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ==================================================
// LIVE KEYSTROKE SANDBOX
// ==================================================

function LiveSandbox() {
  const [typed, setTyped] = useState("");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const finished = typed.length >= SANDBOX_PASSAGE.length;

  useEffect(() => {
    if (startedAt === null || finished) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [startedAt, finished]);

  const correct = useMemo(() => {
    let c = 0;
    for (let i = 0; i < typed.length; i++) {
      if (typed[i] === SANDBOX_PASSAGE[i]) c++;
    }
    return c;
  }, [typed]);

  const elapsedMin =
    startedAt === null
      ? 0
      : Math.max((Math.max(now, startedAt) - startedAt) / 60000, 1 / 600);
  const wpm = startedAt === null ? 0 : Math.round(correct / 5 / elapsedMin);
  const accuracy =
    typed.length === 0 ? 100 : Math.round((correct / typed.length) * 100);

  function handleChange(value: string) {
    if (startedAt === null && value.length > 0) {
      const t = Date.now();
      setStartedAt(t);
      setNow(t);
    }
    setTyped(value.slice(0, SANDBOX_PASSAGE.length));
  }

  function reset() {
    setTyped("");
    setStartedAt(null);
    setNow(0);
    inputRef.current?.focus();
  }

  return (
    <div className="relative mx-auto w-full max-w-[620px]">
      <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-r from-blue-500/70 via-sky-400/40 to-blue-600/70 opacity-80 blur-md" />
      <div className="relative rounded-[1.7rem] border border-blue-300/50 bg-[#071a3b]/95 p-3 shadow-2xl shadow-blue-950/60 sm:p-4">
        <div className="flex items-center justify-between gap-3 px-2 pb-3">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-rose-400" />
            <span className="h-3 w-3 rounded-full bg-amber-400" />
            <span className="h-3 w-3 rounded-full bg-emerald-400" />
            <span className="ml-2 text-[11px] font-bold text-blue-100 sm:text-xs">
              Live typing sandbox
            </span>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 rounded-full bg-blue-500/20 px-3 py-1 text-[9px] font-bold text-blue-200 hover:bg-blue-500/30"
          >
            <RotateCcw className="h-3 w-3" /> RESET
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_108px]">
          <div
            className="cursor-text rounded-xl bg-slate-100 p-4 font-mono text-[12px] leading-6 text-slate-500 shadow-inner sm:text-[13px]"
            onClick={() => inputRef.current?.focus()}
          >
            {SANDBOX_PASSAGE.split("").map((ch, i) => {
              let cls = "";
              if (i < typed.length) {
                cls =
                  typed[i] === ch
                    ? "text-emerald-600"
                    : "rounded bg-rose-100 text-rose-600";
              } else if (i === typed.length) {
                cls = "border-b-2 border-blue-600 text-slate-900";
              }
              return (
                <span key={i} className={cls}>
                  {ch}
                </span>
              );
            })}

            <textarea
              ref={inputRef}
              value={typed}
              onChange={(e) => handleChange(e.target.value)}
              disabled={finished}
              rows={1}
              aria-label="Type the passage here"
              placeholder="Click and start typing…"
              spellCheck={false}
              autoComplete="off"
              className="mt-3 block w-full resize-none rounded-lg border-2 border-blue-400 bg-[#eaf1ff] px-3 py-2 font-sans text-[12px] text-slate-800 outline-none placeholder:text-slate-400 focus:shadow-[0_0_22px_rgba(59,130,246,0.25)]"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-1">
            <PreviewMetric
              icon={<Zap className="h-4 w-4 text-sky-300" />}
              value={String(wpm)}
              label="WPM"
            />
            <PreviewMetric
              icon={<Target className="h-4 w-4 text-emerald-300" />}
              value={`${accuracy}%`}
              label="Accuracy"
            />
            <PreviewMetric
              icon={<Clock3 className="h-4 w-4 text-rose-300" />}
              value={`${Math.round((typed.length / SANDBOX_PASSAGE.length) * 100)}%`}
              label="Progress"
            />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-white/10 px-1 pt-3 text-[9px] font-semibold text-blue-200/70">
          <span>
            {finished
              ? "Done! Pick an exam to practise for real."
              : "Quick demo — not an official test"}
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            Exam-focused
          </span>
        </div>
      </div>
    </div>
  );
}

// ==================================================
// SCORING CALCULATOR
// ==================================================

function ScoreCalculator() {
  const [typedWords, setTypedWords] = useState(400);
  const [errors, setErrors] = useState(12);
  const [minutes, setMinutes] = useState(10);
  const [targetWpm, setTargetWpm] = useState(35);
  const [maxErrorPct, setMaxErrorPct] = useState(7);

  const safeMinutes = Math.max(minutes, 1);
  const grossWpm = typedWords / safeMinutes;
  const netWpm = Math.max((typedWords - errors) / safeMinutes, 0);
  const errorPct = typedWords > 0 ? (errors / typedWords) * 100 : 0;
  const speedOk = netWpm >= targetWpm;
  const errorOk = errorPct <= maxErrorPct;
  const qualified = speedOk && errorOk;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <Calculator className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-sm font-black text-slate-950">
            Qualification calculator
          </h3>
          <p className="text-[11px] text-slate-500">
            Check if your result would clear a typical qualifying test.
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <NumField
          label="Words typed"
          value={typedWords}
          onChange={setTypedWords}
        />
        <NumField label="Errors" value={errors} onChange={setErrors} />
        <NumField label="Minutes" value={minutes} onChange={setMinutes} />
        <NumField
          label="Target WPM"
          value={targetWpm}
          onChange={setTargetWpm}
        />
        <NumField
          label="Max error %"
          value={maxErrorPct}
          onChange={setMaxErrorPct}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <ResultTile label="Gross WPM" value={grossWpm.toFixed(1)} />
        <ResultTile
          label="Net WPM"
          value={netWpm.toFixed(1)}
          tone={speedOk ? "ok" : "bad"}
        />
        <ResultTile
          label="Error %"
          value={`${errorPct.toFixed(1)}%`}
          tone={errorOk ? "ok" : "bad"}
        />
      </div>

      <div
        className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold ${
          qualified
            ? "bg-emerald-50 text-emerald-700"
            : "bg-rose-50 text-rose-700"
        }`}
      >
        {qualified ? (
          <CheckCircle2 className="h-4 w-4" />
        ) : (
          <AlertTriangle className="h-4 w-4" />
        )}
        {qualified
          ? "You would qualify with these numbers."
          : !speedOk && !errorOk
            ? "Speed is below target and errors exceed the limit."
            : !speedOk
              ? "Net speed is below the target."
              : "Error percentage is above the limit."}
      </div>
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </span>
      <input
        type="number"
        min={0}
        value={value}
        onChange={(e) => onChange(Math.max(Number(e.target.value) || 0, 0))}
        className="mt-1 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-bold text-slate-900 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
      />
    </label>
  );
}

function ResultTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "ok" | "bad";
}) {
  const color =
    tone === "ok"
      ? "text-emerald-600"
      : tone === "bad"
        ? "text-rose-600"
        : "text-slate-900";
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-center">
      <p className={`text-lg font-black tabular-nums ${color}`}>{value}</p>
      <p className="mt-0.5 text-[10px] font-semibold text-slate-500">{label}</p>
    </div>
  );
}

// ==================================================
// REUSABLE COMPONENTS
// ==================================================

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-600">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
        {title}
      </h2>
      {description && (
        <p className="mt-2 text-xs leading-6 text-slate-600 sm:text-sm">
          {description}
        </p>
      )}
    </div>
  );
}

function PreviewMetric({
  icon,
  value,
  label,
}: {
  icon: ReactNode;
  value: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.07] p-2.5 sm:flex-col sm:items-start sm:p-3">
      {icon}
      <div>
        <p className="text-sm font-black tabular-nums text-white sm:text-base">
          {value}
        </p>
        <p className="text-[9px] text-blue-100/70">{label}</p>
      </div>
    </div>
  );
}

function StatItem({
  icon,
  value,
  label,
  sublabel,
  last = false,
}: {
  icon: ReactNode;
  value: string;
  label: string;
  sublabel?: string;
  last?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 px-3 py-3 sm:justify-center sm:px-4 ${last ? "col-span-2 sm:col-span-1" : ""}`}
    >
      <span className="shrink-0 text-blue-600">{icon}</span>
      <div className="min-w-0">
        <p className="text-xl font-black leading-none tracking-tight text-slate-950 sm:text-2xl">
          {value}
        </p>
        <p className="mt-1 text-[10px] font-semibold text-slate-600">{label}</p>
        {sublabel && (
          <p className="mt-0.5 text-[8px] text-slate-400">{sublabel}</p>
        )}
      </div>
    </div>
  );
}

function CatalogueStat({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <p className="text-xl font-black tabular-nums text-slate-950">{value}</p>
      <p className="mt-1 text-[10px] font-semibold text-slate-500">{label}</p>
    </div>
  );
}

function ExamCard({ exam }: { exam: TypingExam }) {
  return (
    <article className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex rounded-lg bg-blue-50 px-3 py-1.5 text-[10px] font-black text-blue-700">
          {exam.authority?.slice(0, 5).toUpperCase() || "EXAM"}
        </span>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[9px] font-bold text-emerald-700">
          Active
        </span>
      </div>
      <h3 className="mt-4 text-sm font-black leading-5 text-slate-950">
        {exam.name}
      </h3>
      <p className="mt-1 text-[10px] font-medium leading-5 text-slate-500">
        {exam.authority}
        {exam.post ? ` · ${exam.post}` : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[9px] font-bold text-slate-600">
          {formatScope(exam.scope)}
        </span>
        {exam.state && exam.state !== "ALL_INDIA" && (
          <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-700">
            {exam.state}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center gap-1.5 text-[10px] font-bold text-slate-500">
        <Languages className="h-3.5 w-3.5 text-blue-600" />
        {formatLanguage(exam.language)}
      </div>
      <Link
        to={ROUTES.typingExam(exam._id)}
        className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-50 px-3 py-2.5 pt-2.5 text-[10px] font-extrabold text-blue-700 transition group-hover:bg-blue-600 group-hover:text-white"
      >
        View Details
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </article>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: [string, string][];
}) {
  return (
    <div>
      <h3 className="text-xs font-black text-white">{title}</h3>
      <div className="mt-3 space-y-2.5">
        {links.map(([label, to]) => (
          <Link
            key={label}
            to={to}
            className="block text-xs font-medium text-blue-100/60 transition hover:text-white"
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
