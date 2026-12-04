import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Search,
  Sparkles,
  Keyboard,
  Clock3,
  Target,
  Trophy,
  Globe2,
  ChevronRight,
} from "lucide-react";
import { ROUTES } from "../../../app/config/routes";
import { ENGLISH_LANGUAGE, PRACTICE_LANGUAGES } from "../data/languages";
import { PRACTICE_MODES } from "../data/practiceModes";
import { ModeIcon } from "../components/ModeIcon";
import type { PracticeLanguage, PracticeModeId } from "../types/practice.types";
const ALL = [ENGLISH_LANGUAGE, ...PRACTICE_LANGUAGES];
export default function PracticePage() {
  const navigate = useNavigate();
  const [language, setLanguage] = useState<PracticeLanguage>(ENGLISH_LANGUAGE);
  const [mode, setMode] = useState<PracticeModeId>("word-practice");
  const [search, setSearch] = useState("");
  const [duration, setDuration] = useState(60);
  const filtered = useMemo(
    () =>
      ALL.filter((x) =>
        `${x.name} ${x.nativeName} ${x.script}`
          .toLowerCase()
          .includes(search.toLowerCase()),
      ),
    [search],
  );
  return (
    <div className="min-h-screen bg-[#f5f8ff] text-slate-900">
      <section className="relative isolate overflow-hidden bg-[#0b1f45]">
        <div className="absolute -right-24 -top-36 h-96 w-96 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-5 py-14 md:grid-cols-[1.2fr_.8fr] md:px-8 md:py-20">
          <div className="flex flex-col justify-center">
            <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-100">
              <Sparkles size={14} /> AKSHAR AI · PRACTICE STUDIO
            </div>
            <h1 className="max-w-2xl text-4xl font-black leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
              Every language.{" "}
              <span className="text-cyan-300">Every keystroke.</span> Better
              every day.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-blue-100/80 sm:text-lg">
              Build confident keyboard skills with guided drills, passages,
              speed sessions and accuracy practice across India's scheduled
              languages.
            </p>
            <div className="mt-8 flex flex-wrap gap-3 text-sm text-blue-50">
              <span className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2">
                <Globe2 size={16} />
                23 languages
              </span>
              <span className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2">
                <Keyboard size={16} />
                10 practice modes
              </span>
              <span className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2">
                <Clock3 size={16} />
                No sign-in needed
              </span>
            </div>
          </div>
          <div className="flex items-center justify-center">
            <div className="w-full max-w-md rounded-[2rem] border border-white/15 bg-white/[.08] p-5 shadow-2xl backdrop-blur">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[.2em] text-blue-200">
                    Your practice space
                  </p>
                  <p className="mt-1 text-lg font-bold text-white">
                    Small steps. Strong skills.
                  </p>
                </div>
                <div className="rounded-2xl bg-cyan-300/15 p-3 text-cyan-200">
                  <Keyboard size={25} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  "Q",
                  "W",
                  "E",
                  "R",
                  "T",
                  "Y",
                  "U",
                  "I",
                  "O",
                  "A",
                  "S",
                  "D",
                ].map((k, i) => (
                  <div
                    key={i}
                    className={`flex h-12 items-center justify-center rounded-xl border text-sm font-bold ${i === 4 ? "border-cyan-300/50 bg-cyan-300 text-[#0b1f45]" : "border-white/10 bg-white/10 text-white"}`}
                  >
                    {k}
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-black/15 px-4 py-3">
                <span className="text-sm text-blue-100">
                  Accuracy comes before speed.
                </span>
                <Target className="text-cyan-300" size={18} />
              </div>
            </div>
          </div>
        </div>
      </section>
      <main className="mx-auto max-w-7xl px-5 py-10 md:px-8 md:py-14">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-blue-700">
              Choose your starting point
            </p>
            <h2 className="mt-2 text-3xl font-black tracking-tight">
              Select a language
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Start with English or explore the 22 scheduled Indian languages.
            </p>
          </div>
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              size={17}
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search language or script..."
              className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filtered.map((item) => {
            const selected = language.code === item.code;
            return (
              <button
                key={item.code}
                onClick={() => setLanguage(item)}
                className={`group relative rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-1 hover:shadow-lg ${selected ? "border-blue-600 bg-blue-50 shadow-md shadow-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`}
              >
                <div
                  dir={item.direction}
                  className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl text-xl font-bold ${selected ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 group-hover:bg-blue-100 group-hover:text-blue-700"}`}
                >
                  {item.nativeName.slice(0, 2)}
                </div>
                <p className="font-bold">{item.name}</p>
                <p className="mt-1 text-xs text-slate-500">{item.script}</p>
                {selected && (
                  <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-blue-600 ring-4 ring-blue-100" />
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-14 grid gap-8 lg:grid-cols-[1fr_320px]">
          <section>
            <div className="mb-6">
              <p className="text-xs font-bold uppercase tracking-[.2em] text-blue-700">
                Practice your way
              </p>
              <h2 className="mt-2 text-3xl font-black tracking-tight">
                Choose a practice mode
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                From first-time keyboard learning to focused speed tests.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {PRACTICE_MODES.map((item) => {
                const selected = mode === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setMode(item.id)}
                    className={`flex gap-4 rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md ${selected ? "border-blue-600 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200 bg-white hover:border-blue-300"}`}
                  >
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${selected ? "bg-blue-600 text-white" : "bg-slate-100 text-blue-700"}`}
                    >
                      <ModeIcon mode={item.id} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold">{item.title}</h3>
                        {selected && (
                          <ChevronRight size={18} className="text-blue-700" />
                        )}
                      </div>
                      <p className="mt-1 text-sm leading-5 text-slate-500">
                        {item.description}
                      </p>
                      <span className="mt-3 inline-block rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                        {item.level}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
          <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">
                  Session setup
                </p>
                <h3 className="mt-2 text-xl font-black">Ready when you are</h3>
              </div>
              <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
                <Trophy size={22} />
              </div>
            </div>
            <div className="mt-6 space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-500">LANGUAGE</p>
                <p className="mt-1 text-lg font-bold" dir={language.direction}>
                  {language.nativeName}{" "}
                  <span className="text-sm font-medium text-slate-500">
                    ({language.name})
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {language.keyboardNote}
                </p>
              </div>
              <div className="h-px bg-slate-100" />
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  PRACTICE MODE
                </p>
                <p className="mt-1 font-bold">
                  {PRACTICE_MODES.find((x) => x.id === mode)?.title}
                </p>
              </div>
              {(mode === "timed-practice" || mode === "speed-test") && (
                <div>
                  <label className="text-xs font-semibold text-slate-500">
                    DURATION
                  </label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                  >
                    {[30, 60, 120, 180, 300].map((n) => (
                      <option key={n} value={n}>
                        {n < 60
                          ? `${n} seconds`
                          : `${n / 60} minute${n > 60 ? "s" : ""}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <button
                onClick={() =>
                  navigate(
                    ROUTES.practiceSession(language.code, mode, duration),
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700"
              >
                Start practice <ArrowRight size={17} />
              </button>
              <p className="text-center text-[11px] leading-5 text-slate-400">
                Runs locally in your browser. No API required.
              </p>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
