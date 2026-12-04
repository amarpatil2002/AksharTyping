import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileText,
  GraduationCap,
  Languages,
  LockKeyhole,
  Play,
  ShieldCheck,
  Target,
  Trophy,
  Users,
  Zap,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { useAsyncData } from "../../typing-exam/hooks/useAsyncData";
import { typingExamApi } from "../../typing-exam/services/typingExamApi";
import type { TypingExam } from "../../typing-exam/types/typingExam.types";
import { formatLanguage, formatScope } from "../../typing-exam/utils/format";

// --------------------------------------------------
// STATIC CONTENT
// --------------------------------------------------

const features = [
  {
    icon: Zap,
    title: "Exam-specific practice",
    description:
      "Prepare with passages and requirements relevant to your selected government examination.",
    color: "bg-blue-50 text-blue-600 border-blue-100",
  },
  {
    icon: BookOpen,
    title: "Multiple typing types",
    description:
      "Practice word-based, character-based and hybrid typing examinations.",
    color: "bg-sky-50 text-sky-600 border-sky-100",
  },
  {
    icon: Languages,
    title: "Multiple languages",
    description:
      "Find examinations and passages in the languages supported by the platform.",
    color: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
  {
    icon: BarChart3,
    title: "Detailed result analysis",
    description:
      "Review speed, accuracy and typing mistakes after your practice attempt.",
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
    title: "Select passage",
    description: "Choose an available demo or practice passage.",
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
    description: "Understand your typing speed, accuracy and mistakes.",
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
      "The examination catalogue displays the active examinations currently available on Akshar AI. The list is loaded from the platform database.",
  },
  {
    question: "Which typing formats are supported?",
    answer:
      "The platform supports word-based, character-based and hybrid typing examination formats. Availability depends on the selected examination.",
  },
  {
    question: "How are speed and accuracy calculated?",
    answer:
      "Calculations depend on the selected examination's configured rules. Where official rules are not verified, results should be treated as practice estimates rather than official scores.",
  },
  {
    question: "Why should I create an account?",
    answer:
      "Registered users can access protected practice passages, save attempts and review their practice history.",
  },
];

// --------------------------------------------------
// LANDING PAGE
// --------------------------------------------------

export function LandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const { data, loading, error } = useAsyncData(
    () => typingExamApi.getTypingExams(),
    [],
  );

  const exams = useMemo(() => data ?? [], [data]);

  const languages = useMemo(
    () => new Set(exams.map((exam) => exam.language).filter(Boolean)),
    [exams],
  );

  const centralExams = useMemo(
    () => exams.filter((exam) => exam.scope === "CENTRAL").length,
    [exams],
  );

  const stateExams = useMemo(
    () => exams.filter((exam) => exam.scope === "STATE").length,
    [exams],
  );

  const featuredExams = useMemo(() => exams.slice(0, 4), [exams]);

  return (
    <div className="min-h-screen overflow-hidden bg-[#f6f9ff] text-slate-900">
      <main>
        {/* =========================================
            HERO SECTION
        ========================================= */}

        <section className="relative isolate overflow-hidden bg-[#071b3d] text-white">
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_18%_70%,rgba(37,99,235,0.35),transparent_42%),radial-gradient(ellipse_at_88%_48%,rgba(14,116,204,0.25),transparent_38%),linear-gradient(120deg,#061638_0%,#08265b_55%,#071b3d_100%)]" />

          <div className="pointer-events-none absolute -left-24 top-32 -z-10 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />

          <div className="pointer-events-none absolute -right-24 bottom-0 -z-10 h-80 w-80 rounded-full bg-sky-500/20 blur-3xl" />

          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-16 sm:px-6 sm:pt-20 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:pb-24 lg:pt-24">
            {/* Hero content */}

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
                speed and accuracy, and understand your performance — all in one
                place.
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

            {/* Typing workspace preview */}

            <div className="relative mx-auto w-full max-w-[620px]">
              <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-r from-blue-500/70 via-sky-400/40 to-blue-600/70 opacity-80 blur-md" />

              <div className="relative rounded-[1.7rem] border border-blue-300/50 bg-[#071a3b]/95 p-3 shadow-2xl shadow-blue-950/60 sm:p-4">
                <div className="flex items-center justify-between gap-3 px-2 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-rose-400" />
                    <span className="h-3 w-3 rounded-full bg-amber-400" />
                    <span className="h-3 w-3 rounded-full bg-emerald-400" />

                    <span className="ml-2 text-[11px] font-bold text-blue-100 sm:text-xs">
                      Typing Practice Preview
                    </span>
                  </div>

                  <span className="rounded-full bg-blue-500/20 px-3 py-1 text-[9px] font-bold text-blue-200">
                    UI PREVIEW
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-[1fr_108px]">
                  <div className="space-y-3">
                    <div className="rounded-xl bg-slate-100 p-4 text-[12px] leading-6 text-slate-800 shadow-inner sm:text-[13px]">
                      Government offices depend on accurate records and timely
                      communication. The efficient use of technology has made
                      the process faster and more transparent.
                    </div>

                    <div className="min-h-[105px] rounded-xl border-2 border-blue-400 bg-[#eaf1ff] p-4 text-[12px] leading-6 text-slate-800 shadow-[0_0_22px_rgba(59,130,246,0.2)] sm:text-[13px]">
                      Government offices depend on accurate records and timely
                      communication. The
                      <span className="ml-1 inline-block h-4 w-0.5 animate-pulse bg-blue-700 align-middle" />
                      <p className="mt-2 text-[9px] font-semibold uppercase tracking-wider text-blue-600">
                        Typing area preview
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-1">
                    <PreviewMetric
                      icon={<Clock3 className="h-4 w-4 text-sky-300" />}
                      value="10:00"
                      label="Duration"
                    />

                    <PreviewMetric
                      icon={<Target className="h-4 w-4 text-emerald-300" />}
                      value="—"
                      label="Accuracy"
                    />

                    <PreviewMetric
                      icon={<BarChart3 className="h-4 w-4 text-rose-300" />}
                      value="—"
                      label="WPM"
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-white/10 px-1 pt-3 text-[9px] font-semibold text-blue-200/70">
                  <span>Illustrative workspace — not a live test</span>

                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Exam-focused
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================
            STATISTICS
        ========================================= */}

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
              sublabel="Word · Character · Hybrid"
            />

            <StatItem
              icon={<Users className="h-7 w-7" />}
              value="Free"
              label="Demo access"
              last
            />
          </div>
        </section>

        {/* =========================================
            EXAMINATION CATALOGUE
        ========================================= */}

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

            {/* Catalogue statistics */}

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

            {/* Loading */}

            {loading && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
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

            {/* Error */}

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

            {/* Empty state */}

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

            {/* Exam cards */}

            {!loading && !error && featuredExams.length > 0 && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {featuredExams.map((exam) => (
                  <ExamCard key={exam._id} exam={exam} />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* =========================================
            FEATURES
        ========================================= */}

        <section id="features" className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="WHY CHOOSE AKSHAR AI?"
              title="Preparation Built Around Your Exam"
              description="A focused typing practice platform designed for the requirements of Indian government examinations."
            />

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => {
                const Icon = feature.icon;

                return (
                  <article
                    key={feature.title}
                    className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg"
                  >
                    <span
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${feature.color}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>

                    <h3 className="mt-4 text-sm font-black text-slate-950">
                      {feature.title}
                    </h3>

                    <p className="mt-2 text-xs leading-6 text-slate-600">
                      {feature.description}
                    </p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* =========================================
            HOW IT WORKS
        ========================================= */}

        <section className="bg-[#f6f9ff] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
            <SectionHeading
              eyebrow="GET STARTED"
              title="How Akshar AI Works"
              description="Start your typing exam preparation in four simple steps."
            />

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step, index) => {
                const Icon = step.icon;

                return (
                  <article
                    key={step.number}
                    className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-md"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-xs font-black text-white">
                        {step.number}
                      </span>

                      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                        <Icon className="h-5 w-5" />
                      </span>
                    </div>

                    <h3 className="mt-4 text-sm font-black text-slate-950">
                      {step.title}
                    </h3>

                    <p className="mt-2 text-xs leading-6 text-slate-600">
                      {step.description}
                    </p>

                    {index < steps.length - 1 && (
                      <ArrowRight className="absolute -right-3 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 text-blue-600 lg:block" />
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* =========================================
            GUEST ACCESS + FAQ
        ========================================= */}

        <section className="bg-white py-14 sm:py-16">
          <div className="mx-auto grid max-w-7xl gap-5 px-5 sm:px-6 lg:grid-cols-2 lg:px-8">
            {/* Guest comparison */}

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

                {[
                  ["Browse examinations", true, true],
                  ["View exam specifications", true, true],
                  ["Guest-enabled demo tests", true, true],
                  ["Protected practice", false, true],
                  ["Save attempt history", false, true],
                  ["Review saved progress", false, true],
                ].map(([label, guest, registered]) => (
                  <div
                    key={String(label)}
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
                  Register
                  <ArrowRight className="ml-1 inline h-3 w-3" />
                </Link>
              </div>
            </div>

            {/* FAQ */}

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
                          className={`h-4 w-4 shrink-0 text-blue-600 transition-transform ${
                            isOpen ? "rotate-180" : ""
                          }`}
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

        {/* =========================================
            FINAL CTA
        ========================================= */}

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

      {/* =========================================
          FOOTER
      ========================================= */}

      <footer className="bg-[#071b3d] text-white">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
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
              title="Platform"
              links={[
                ["Home", ROUTES.home],
                ["Examinations", ROUTES.typingExams],
                ["Dashboard", ROUTES.dashboard],
              ]}
            />

            <FooterColumn
              title="Account"
              links={[
                ["Log in", ROUTES.login],
                ["Create account", ROUTES.register],
              ]}
            />

            <FooterColumn
              title="Help & information"
              links={[
                ["Features", "#features"],
                ["FAQs", "#faq"],
                ["Explore exams", "#exams"],
              ]}
            />
          </div>

          <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-5 text-[10px] font-medium text-blue-100/55 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Akshar AI. All rights reserved.</p>

            <p>Made for Indian government typing exam aspirants.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

// --------------------------------------------------
// REUSABLE COMPONENTS
// --------------------------------------------------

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
        <p className="text-sm font-black text-white sm:text-base">{value}</p>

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
      className={`flex items-center gap-3 px-3 py-3 sm:justify-center sm:px-4 ${
        last ? "col-span-2 sm:col-span-1" : ""
      }`}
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
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-50 px-3 py-2.5 text-[10px] font-extrabold text-blue-700 transition group-hover:bg-blue-600 group-hover:text-white"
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
            key={to}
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
