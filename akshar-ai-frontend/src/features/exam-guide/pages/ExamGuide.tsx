import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FileText,
  Keyboard,
  Languages,
  Lightbulb,
  Search,
  Target,
  Timer,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";

// ==================================================
// STATIC GUIDE DATA
// Figures are indicative, based on commonly published notifications.
// Always confirm with the latest official recruitment notice.
// ==================================================

type Region = "Central" | "Maharashtra" | "Rajasthan";

const boards: {
  name: string;
  region: Region;
  q: string;
  posts: string;
  languages: string;
  speed: string;
  duration: string;
  format: string;
  notes: string[];
}[] = [
  {
    name: "SSC",
    region: "Central",
    q: "SSC",
    posts: "CHSL – LDC / JSA, DEO",
    languages: "English · Hindi",
    speed: "35 WPM English · 30 WPM Hindi (LDC/JSA)",
    duration: "10 min English · 15 min Hindi",
    format: "Net word speed; DEO tested on key depressions per hour",
    notes: [
      "Qualifying in nature for most posts",
      "DEO: 8,000 key depressions per hour",
    ],
  },
  {
    name: "MPSC",
    region: "Maharashtra",
    q: "MPSC",
    posts: "Group C – Clerk-Typist",
    languages: "Marathi · English",
    speed: "40 WPM English · 30 WPM Marathi",
    duration: "10 minutes",
    format: "Qualifying test with error-percentage limit",
    notes: [
      "Open and reserved categories can have different error limits",
      "Compensatory time may apply under rules",
    ],
  },
  {
    name: "Bombay High Court",
    region: "Maharashtra",
    q: "Bombay",
    posts: "Junior Clerk",
    languages: "Marathi · English",
    speed: "See official notification",
    duration: "See official notification",
    format: "Typing skill test after the written exam",
    notes: ["Pattern is released with each recruitment notice"],
  },
  {
    name: "RSSB",
    region: "Rajasthan",
    q: "RSSB",
    posts: "Junior Assistant, LDC Gr. II",
    languages: "Hindi · English",
    speed: "See official notification",
    duration: "See official notification",
    format: "Computer typing test in Hindi (Mangal / Kruti Dev) and English",
    notes: ["Hindi layout and font are specified in the notice"],
  },
];

const formats = [
  {
    icon: FileText,
    title: "Word-based (WPM)",
    text: "Every 5 keystrokes (including spaces) count as one word. Net speed subtracts errors from gross words.",
    formula: "Net WPM = (Typed words − Errors) ÷ Minutes",
  },
  {
    icon: Keyboard,
    title: "Key depression (KDPH)",
    text: "Counts every key pressed per hour. Used for data-entry style skill tests.",
    formula: "8,000 KDPH ≈ 133 keys per minute",
  },
  {
    icon: Target,
    title: "Accuracy / error %",
    text: "Many qualifying tests set a maximum error percentage on top of the speed target.",
    formula: "Error % = Errors ÷ Typed words × 100",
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
  { name: "Remington CBI", script: "Hindi", note: "Common in Rajasthan tests" },
  {
    name: "Kruti Dev / DevLys",
    script: "Hindi",
    note: "Font-based Hindi typing",
  },
];

const rules = [
  {
    icon: Timer,
    title: "Timer starts on first key",
    text: "The clock begins with your first keystroke and cannot be paused.",
  },
  {
    icon: AlertTriangle,
    title: "Know the error rules",
    text: "Full mistakes, half mistakes and omissions are counted differently by exam.",
  },
  {
    icon: Keyboard,
    title: "Restricted keys",
    text: "Some exams disable backspace, copy-paste or cursor movement.",
  },
  {
    icon: Clock3,
    title: "Compensatory time",
    text: "Eligible candidates may receive extra time as per official rules.",
  },
];

const roadmap = [
  {
    week: "Week 1",
    title: "Learn the layout",
    text: "Master home-row positions on your exam's keyboard layout. Aim for accuracy over speed.",
  },
  {
    week: "Week 2",
    title: "Build accuracy",
    text: "Practise short passages. Keep errors under 3% before pushing for speed.",
  },
  {
    week: "Week 3–4",
    title: "Increase speed",
    text: "Take timed passages and raise your target by 3–5 WPM every few days.",
  },
  {
    week: "Final week",
    title: "Mock exams",
    text: "Attempt full-length passages in exam conditions with the real time limit.",
  },
];

const tips = [
  "Keep your eyes on the source text, not the keyboard.",
  "Sit upright with wrists relaxed and elbows at about 90°.",
  "Do not correct every small slip if the exam rules penalise time heavily.",
  "Practise punctuation and numbers – they are common error sources.",
  "Rest your eyes and hands between sessions to avoid fatigue.",
];

const faqs = [
  {
    q: "Is the typing test qualifying or ranked?",
    a: "It depends on the exam. Many tests are qualifying only (you must clear the speed and error limit), while a few carry marks. Check the exam specification.",
  },
  {
    q: "Which keyboard layout should I practise on?",
    a: "Use the layout named in the official notification. For Hindi, Inscript, Remington Gail, Remington CBI and Kruti Dev are all used by different bodies.",
  },
  {
    q: "How is a 'word' counted?",
    a: "In most word-based tests, five keystrokes including spaces and punctuation are counted as one word.",
  },
  {
    q: "Are Akshar AI results official?",
    a: "No. Results are practice estimates based on each exam's configured rules.",
  },
];

const REGIONS: ("All" | Region)[] = [
  "All",
  "Central",
  "Maharashtra",
  "Rajasthan",
];

export function ExamGuidePage() {
  const [region, setRegion] = useState<"All" | Region>("All");
  const [query, setQuery] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return boards.filter(
      (b) =>
        (region === "All" || b.region === region) &&
        (!q || `${b.name} ${b.posts} ${b.languages}`.toLowerCase().includes(q)),
    );
  }, [region, query]);

  return (
    <div className="min-h-screen bg-[#f6f9ff] text-slate-900">
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-[#071b3d] text-white">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_15%_80%,rgba(37,99,235,0.35),transparent_45%),radial-gradient(ellipse_at_85%_20%,rgba(14,116,204,0.25),transparent_40%)]" />
        <div className="mx-auto max-w-5xl px-5 pb-16 pt-14 sm:px-6 sm:pt-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-blue-300/25 bg-white/10 px-3.5 py-2 text-[10px] font-extrabold tracking-wide text-blue-100">
            <BookOpen className="h-3.5 w-3.5 text-sky-300" />
            EXAM GUIDE
          </span>
          <h1 className="mt-5 text-4xl font-black tracking-tight sm:text-5xl">
            Everything about government typing tests
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-blue-100/80 sm:text-base">
            Requirements by exam board, how speed is measured, keyboard layouts,
            exam-day rules and a practice roadmap.
          </p>
          <div className="mt-7 flex flex-wrap gap-3 text-[11px] font-bold text-blue-100">
            {[
              "Speed targets",
              "Error limits",
              "Keyboard layouts",
              "Practice plan",
            ].map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Boards */}
      <section className="py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-600">
            REQUIREMENTS BY BOARD
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Typing exam requirements
          </h2>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {REGIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRegion(r)}
                  aria-pressed={region === r}
                  className={`rounded-full border px-4 py-1.5 text-xs font-bold transition ${
                    region === r
                      ? "border-blue-600 bg-blue-600 text-white shadow"
                      : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search board or post…"
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs font-semibold outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {visible.map((b) => (
              <article
                key={b.name}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-slate-950">
                      {b.name}
                    </h3>
                    <p className="text-[11px] font-semibold text-slate-500">
                      {b.posts}
                    </p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
                    {b.region}
                  </span>
                </div>

                <dl className="mt-4 grid gap-2 text-[11px] sm:grid-cols-[90px_1fr]">
                  <dt className="font-bold text-slate-400">Languages</dt>
                  <dd className="font-semibold text-slate-700">
                    {b.languages}
                  </dd>
                  <dt className="font-bold text-slate-400">Speed</dt>
                  <dd className="font-semibold text-slate-700">{b.speed}</dd>
                  <dt className="font-bold text-slate-400">Duration</dt>
                  <dd className="font-semibold text-slate-700">{b.duration}</dd>
                  <dt className="font-bold text-slate-400">Format</dt>
                  <dd className="font-semibold text-slate-700">{b.format}</dd>
                </dl>

                <ul className="mt-3 space-y-1">
                  {b.notes.map((n) => (
                    <li
                      key={n}
                      className="flex items-start gap-2 text-[11px] text-slate-600"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-500" />
                      {n}
                    </li>
                  ))}
                </ul>

                <Link
                  to={`${ROUTES.typingExams}?q=${encodeURIComponent(b.q)}`}
                  className="group mt-4 inline-flex items-center gap-1.5 text-[11px] font-extrabold text-blue-700 hover:text-blue-900"
                >
                  View {b.name} exams
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </article>
            ))}
          </div>

          {visible.length === 0 && (
            <p className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs font-semibold text-slate-500">
              No boards match your filters.
            </p>
          )}

          <p className="mt-4 text-[11px] text-slate-500">
            Figures are indicative. Always confirm with the latest official
            recruitment notice.
          </p>
        </div>
      </section>

      {/* Formats */}
      <section className="bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-600">
            HOW SPEED IS MEASURED
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Typing formats explained
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {formats.map(({ icon: Icon, title, text, formula }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200 p-5"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-sm font-black text-slate-950">
                  {title}
                </h3>
                <p className="mt-1.5 text-xs leading-6 text-slate-600">
                  {text}
                </p>
                <p className="mt-3 rounded-lg bg-slate-100 px-3 py-2 font-mono text-[11px] font-bold text-slate-700">
                  {formula}
                </p>
              </div>
            ))}
          </div>

          <h3 className="mt-10 flex items-center gap-2 text-sm font-black text-slate-950">
            <Languages className="h-4 w-4 text-blue-600" />
            Keyboard layouts
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {layouts.map((l) => (
              <div
                key={l.name}
                className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-3"
              >
                <p className="text-xs font-black text-slate-900">{l.name}</p>
                <span className="mt-1 inline-block rounded bg-blue-100 px-1.5 py-0.5 text-[9px] font-bold text-blue-700">
                  {l.script}
                </span>
                <p className="mt-1.5 text-[10px] text-slate-500">{l.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Rules */}
      <section className="bg-[#071b3d] py-14 text-white">
        <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
          <p className="text-[10px] font-black uppercase tracking-[0.18em] text-sky-300">
            EXAM-DAY RULES
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">
            What to expect in the real test
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {rules.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="rounded-2xl border border-white/10 bg-white/[0.06] p-5"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/20 text-sky-300">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-3 text-sm font-black">{title}</h3>
                <p className="mt-1.5 text-xs leading-6 text-blue-100/70">
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Roadmap + tips */}
      <section className="py-14 sm:py-16">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 sm:px-6 lg:grid-cols-[1.3fr_1fr] lg:px-8">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-blue-600">
              PRACTICE PLAN
            </p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
              A 4-week roadmap
            </h2>
            <ol className="mt-6 space-y-4 border-l-2 border-blue-100 pl-6">
              {roadmap.map((r) => (
                <li key={r.week} className="relative">
                  <span className="absolute -left-[33px] top-1 h-3 w-3 rounded-full border-2 border-white bg-blue-600 ring-2 ring-blue-200" />
                  <p className="text-[10px] font-black uppercase tracking-wider text-blue-600">
                    {r.week}
                  </p>
                  <h3 className="text-sm font-black text-slate-950">
                    {r.title}
                  </h3>
                  <p className="mt-1 text-xs leading-6 text-slate-600">
                    {r.text}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <div className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-black text-slate-950">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              Quick tips
            </h3>
            <ul className="mt-4 space-y-3">
              {tips.map((t) => (
                <li
                  key={t}
                  className="flex items-start gap-2.5 text-xs leading-6 text-slate-700"
                >
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* FAQ + CTA */}
      <section className="bg-white py-14">
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          <h2 className="text-center text-2xl font-black tracking-tight text-slate-950">
            Common questions
          </h2>
          <div className="mt-6 space-y-2">
            {faqs.map((f, i) => {
              const open = openFaq === i;
              return (
                <div
                  key={f.q}
                  className="overflow-hidden rounded-xl border border-slate-200"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : i)}
                    aria-expanded={open}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-blue-50/50"
                  >
                    <span className="text-xs font-bold text-slate-800">
                      {f.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-blue-600 transition-transform ${open ? "rotate-180" : ""}`}
                    />
                  </button>
                  {open && (
                    <p className="border-t border-slate-100 px-4 py-3 text-xs leading-6 text-slate-600">
                      {f.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#123b9a] to-[#1747b9] p-6 text-white sm:flex-row">
            <div>
              <h3 className="text-lg font-black">Ready to practise?</h3>
              <p className="mt-1 text-xs text-blue-100">
                Pick your exam and start with a free demo passage.
              </p>
            </div>
            <Link
              to={ROUTES.typingExams}
              className="group inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-white px-5 text-xs font-extrabold text-blue-700 transition hover:bg-blue-50"
            >
              Explore Exams
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
