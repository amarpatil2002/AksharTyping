import { useMemo } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  AlignLeft,
  ArrowRight,
  BookOpen,
  Clock,
  FileText,
  Gauge,
  GraduationCap,
  Hash,
  Keyboard,
  Languages,
  Layers,
  ShieldCheck,
  Sparkles,
  Type,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { PracticeFonts } from "../../typing-practice/components";
import {
  LANGUAGES,
  MODE_INFO,
  MODE_ORDER,
  findLanguage,
  type PracticeMode,
} from "../../typing-practice/data/languages";
import { practiceUrl } from "../../typing-practice/utils/urls";
import { useAsyncData } from "../../typing-exam/hooks/useAsyncData";
import { typingExamApi } from "../../typing-exam/services/typingExamApi";
import type { ExamWithSpecification } from "../../typing-exam/types/typingExam.types";
import { formatLanguage, formatScope } from "../../typing-exam/utils/format";

// ==================================================
// STATIC CONTENT
// ==================================================

const MODE_ICONS: Record<PracticeMode, typeof Layers> = {
  basics: Layers,
  words: Type,
  sentences: AlignLeft,
  paragraph: FileText,
  numbers: Hash,
};

const whyCards = [
  {
    icon: Sparkles,
    iconClass: "bg-indigo-100 text-indigo-600",
    title: "Grapheme-Aware Indic Validation",
    text: "Half-typed consonants waiting for a matra or conjunct joiner are never penalized mid-character, giving authentic Devanagari, Dravidian, and Eastern script feedback.",
  },
  {
    icon: Gauge,
    iconClass: "bg-emerald-100 text-emerald-600",
    title: "100% Browser-Side Speed Engine",
    text: "Net WPM, Gross WPM, KDPH, and missed-character drills are calculated instantly in your browser and saved locally without requiring an account.",
  },
  {
    icon: ShieldCheck,
    iconClass: "bg-amber-100 text-amber-700",
    title: "Exam-Realistic Error Rules",
    text: "Toggle Backspace off to simulate strict clerical skill tests, review word vs. character mistakes, and benchmark against MPSC and SSC cutoffs.",
  },
];

// ==================================================
// LANDING PAGE
// ==================================================

export function LandingPage() {
  // Every active exam with its summary specification, in one request.
  const { data, loading, error } = useAsyncData(
    () => typingExamApi.getExamSpecificationList(),
    [],
  );

  const exams = useMemo(() => (data ?? []).slice(0, 4), [data]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased">
      {/* Loads the Indic fonts used by the language cards below. */}
      <PracticeFonts />

      {/* ================= 1. HERO ================= */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-white via-indigo-50/40 to-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-bold text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  Multilingual Typing Practice &amp; Government Exam Simulator
                </span>
              </div>

              <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.12]">
                Master Indian Language &amp; English Typing with{" "}
                <span className="bg-gradient-to-r from-indigo-600 to-indigo-800 bg-clip-text text-transparent">
                  Exam-Grade Precision
                </span>
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Start from home-row fundamentals in {LANGUAGES.length} languages
                with instant browser-side speed analytics, or benchmark yourself
                on official government clerk and stenographer exam
                specifications.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={ROUTES.practice}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/25 transition hover:-translate-y-0.5 hover:bg-indigo-700"
                >
                  <Keyboard className="h-4 w-4" />
                  Explore Free Practice
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  to={ROUTES.typingExams}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-slate-800 shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/60 hover:text-indigo-700"
                >
                  <GraduationCap className="h-4 w-4 text-indigo-600" />
                  Browse Typing Exams
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-slate-200/80 pt-6 sm:max-w-lg">
                <HeroStat
                  value={String(LANGUAGES.length)}
                  label="Active Languages"
                />
                <HeroStat value="0 ms" label="Client-Side Scoring" accent />
                <HeroStat value="WPM & KDPH" label="Exam-Standard Metrics" />
              </div>
            </div>

            {/* Right: two learning tracks */}
            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-indigo-950/5 sm:p-7">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    Two Dedicated Learning Tracks
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                    Akshar AI Platform
                  </span>
                </div>

                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-sm font-extrabold text-indigo-950">
                        <Keyboard className="h-4 w-4 text-indigo-600" />
                        1. Free Typing Practice Studio
                      </span>
                      <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                        No Login
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      Stage 1–5 beginner lessons, on-screen finger &amp; key
                      hints, grapheme-aware Indic validation, and weak-key
                      recovery drills computed locally in your browser.
                    </p>
                    <Link
                      to={ROUTES.practice}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline"
                    >
                      Go to Practice Hub
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-sm font-extrabold text-slate-900">
                        <GraduationCap className="h-4 w-4 text-slate-700" />
                        2. Government Typing Exams
                      </span>
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                        Official Rules
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      Full-length exam simulations with official passages,
                      custom user passages, strict backspace rules, and detailed
                      word/character error analytics.
                    </p>
                    <Link
                      to={ROUTES.typingExams}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-slate-800 hover:text-indigo-700 hover:underline"
                    >
                      View Typing Exams
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 2. LANGUAGES ================= */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
              Multilingual Script Support
            </span>
            <h2 className="mt-1 text-2xl font-black text-slate-950 sm:text-3xl">
              Supported Languages &amp; Keyboard Layouts
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Click any language card to begin Stage 1 practice immediately.
            </p>
          </div>
          <Link
            to={ROUTES.practice}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700"
          >
            Open Language Picker
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {LANGUAGES.map((lang) => (
            <Link
              key={lang.key}
              // Opens Stage 1 (untimed) with the language's default layout.
              to={practiceUrl(lang.key, "basics", {
                duration: MODE_INFO.basics.defaultDuration,
                stage: 1,
                layout: lang.layouts[0].id,
              })}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 group-hover:text-indigo-700">
                      {lang.label}
                    </h3>
                    <div className="mt-1 flex items-center gap-1.5">
                      <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                        {lang.script}
                      </span>
                      {lang.rtl && (
                        <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-xs font-bold text-amber-700">
                          RTL
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className={`text-xl font-bold text-indigo-600 ${lang.fontClass}`}
                  >
                    {lang.nativeName}
                  </span>
                </div>

                <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-500">
                  {lang.scriptNote}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <span className="truncate font-semibold text-slate-700">
                  {lang.layouts.map((l) => l.name).join(", ")}
                </span>
                <span className="shrink-0 pl-2 font-bold text-indigo-600 transition-transform group-hover:translate-x-0.5">
                  Practice →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ================= 3. PRACTICE MODES ================= */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
              Structured Curriculum
            </span>
            <h2 className="mt-1 text-2xl font-black text-slate-950 sm:text-3xl">
              {MODE_ORDER.length} Progressive Practice Modes
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Build accuracy first without timer pressure, then progress to
              timed words, sentences, paragraphs, and numeric key drills.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {MODE_ORDER.map((modeKey) => {
              const info = MODE_INFO[modeKey];
              const Icon = MODE_ICONS[modeKey];
              return (
                <Link
                  key={modeKey}
                  to={practiceUrl("english", modeKey, {
                    duration: info.defaultDuration,
                    stage: 1,
                    layout: "en_qwerty",
                  })}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 text-left transition hover:border-indigo-300 hover:bg-white hover:shadow-md"
                >
                  <div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 transition group-hover:bg-indigo-600 group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-base font-extrabold text-slate-900">
                      {info.label}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                      {info.desc}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between pt-2 text-xs font-bold text-indigo-600">
                    <span>
                      {info.defaultDuration === 0
                        ? "Untimed"
                        : `${Math.round(info.defaultDuration / 60)} min default`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= 4. GOVERNMENT EXAMS (live) ================= */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
              Official Exam Simulations
            </span>
            <h2 className="mt-1 text-2xl font-black text-slate-950 sm:text-3xl">
              Government Typing Exams &amp; Specifications
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
              Review official speed cutoffs, passage durations, and guest demo
              availability, or prepare first in the free practice studio.
            </p>
          </div>

          <Link
            to={ROUTES.typingExams}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-indigo-700"
          >
            <GraduationCap className="h-4 w-4" />
            View All Exams
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading && (
          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="h-6 w-28 rounded-lg bg-slate-100" />
                <div className="mt-4 h-5 w-3/4 rounded bg-slate-100" />
                <div className="mt-3 h-3 w-1/2 rounded bg-slate-100" />
                <div className="mt-6 h-10 rounded-xl bg-slate-100" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="mt-7 rounded-2xl border border-rose-200 bg-white p-8 text-center">
            <p className="text-sm font-bold text-rose-700">
              Unable to load examinations right now.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              You can still open the full examination catalogue.
            </p>
            <Link
              to={ROUTES.typingExams}
              className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
            >
              Open Examination Catalogue
            </Link>
          </div>
        )}

        {!loading && !error && exams.length === 0 && (
          <div className="mt-7 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <GraduationCap className="mx-auto h-9 w-9 text-indigo-600" />
            <h3 className="mt-3 text-sm font-black text-slate-900">
              No active examinations available
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Please check the catalogue again later.
            </p>
          </div>
        )}

        {!loading && !error && exams.length > 0 && (
          <div className="mt-7 grid animate-fade-in grid-cols-1 gap-4 motion-reduce:animate-none md:grid-cols-2">
            {exams.map((item) => (
              <ExamCard key={item.exam._id} item={item} />
            ))}
          </div>
        )}
      </section>

      {/* ================= 5. WHY AKSHAR AI ================= */}
      <section className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600">
              Built for Accuracy &amp; Speed
            </span>
            <h2 className="mt-1 text-2xl font-black text-slate-950 sm:text-3xl">
              Why Learners Improve Faster on Akshar AI
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {whyCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6"
                >
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.iconClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-extrabold text-slate-900">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {card.text}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-indigo-600 to-indigo-800 p-7 text-white shadow-lg sm:flex-row">
            <div>
              <h3 className="text-xl font-black">
                Ready to build effortless typing rhythm?
              </h3>
              <p className="mt-1 text-xs text-indigo-100">
                Start with Stage 1 Home Row in any language, completely free.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to={ROUTES.practice}
                className="rounded-xl bg-white px-5 py-3 text-xs font-extrabold text-indigo-700 shadow-sm hover:bg-indigo-50"
              >
                Start Free Practice
              </Link>
              <Link
                to={ROUTES.examGuide}
                className="rounded-xl border border-white/30 px-5 py-3 text-xs font-bold text-white hover:bg-white/10"
              >
                Read Exam Guide
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="bg-[#071b3d] text-white">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
            <div>
              <Link
                to={ROUTES.home}
                className="inline-flex items-center gap-2 text-xl font-black tracking-tight"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600">
                  <BookOpen className="h-4 w-4" />
                </span>
                Akshar <span className="text-sky-400">AI</span>
              </Link>
              <p className="mt-3 max-w-xs text-xs leading-6 text-indigo-100/65">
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
                ["Free typing practice", ROUTES.practice],
                ["Practice history", `${ROUTES.practice}?tab=history`],
                ["Log in", ROUTES.login],
                ["Create account", ROUTES.register],
              ]}
            />
          </div>

          <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-5 text-xs font-medium text-indigo-100/55 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Akshar AI. All rights reserved.</p>
            <p>Practice results are estimates and are not official scores.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ==================================================
// SMALL COMPONENTS
// ==================================================

function HeroStat({
  value,
  label,
  accent = false,
}: {
  value: string;
  label: string;
  accent?: boolean;
}) {
  return (
    <div>
      <div
        className={`text-2xl font-black ${
          accent ? "text-indigo-600" : "text-slate-900"
        }`}
      >
        {value}
      </div>
      <div className="text-xs font-medium text-slate-500">{label}</div>
    </div>
  );
}

function formatMinutes(seconds: number) {
  return `${Math.round(seconds / 60)} min`;
}

function ExamCard({ item }: { item: ExamWithSpecification }): ReactNode {
  const { exam, specification } = item;

  // QUALIFYING_SPEED is the pass speed; FULL_MARKS_BENCHMARK is not.
  const qualifying = specification.speedRequirements.find(
    (s) => s.purpose === "QUALIFYING_SPEED",
  );

  // "Practice First" opens free practice in the exam's own language
  // (falls back to the practice hub when the language is not recognised).
  const practiceLanguage = findLanguage(exam.textMetadata.language);
  const practiceTo = practiceLanguage
    ? practiceUrl(practiceLanguage.key, "words", {
        duration: MODE_INFO.words.defaultDuration,
        layout: practiceLanguage.layouts[0].id,
      })
    : ROUTES.practice;

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
            {exam.authority}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">
            {formatScope(exam.scope)}
            {exam.state && exam.state !== "ALL_INDIA" ? ` · ${exam.state}` : ""}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-extrabold text-slate-900">
          {exam.name}
        </h3>
        {exam.post && (
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            {exam.post}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-700">
          {qualifying && (
            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-bold">
              Min {qualifying.speed.value} {qualifying.speed.unit}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-semibold">
            <Clock className="h-3 w-3" />
            {formatMinutes(exam.durationSeconds)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-semibold">
            <Languages className="h-3 w-3" />
            {formatLanguage(exam.textMetadata.language)}
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-3.5">
        <Link
          to={ROUTES.typingExam(exam._id)}
          className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-center text-xs font-bold text-white transition hover:bg-indigo-700"
        >
          Open Exam Details
        </Link>
        <Link
          to={practiceTo}
          className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
        >
          Practice First
        </Link>
      </div>
    </div>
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
            className="block text-xs font-medium text-indigo-100/60 transition hover:text-white"
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
