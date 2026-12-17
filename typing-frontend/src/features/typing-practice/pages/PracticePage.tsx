import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Globe,
  History,
  Keyboard,
  Search,
  Sparkles,
} from "lucide-react";

import {
  FAMILY_FILTERS,
  LANGUAGES,
  getLanguage,
  getLayout,
  type LanguageFamily,
} from "../data/languages";
import { HistoryPanel } from "../components/HistoryPanel";
import { KeyMapExplorer } from "../components/KeyMapExplorer";
import { PracticeFonts } from "../components/PracticeFonts";
import { loadPrefs, savePrefs } from "../utils/storage";
import { practiceTabUrl, practiceUrl, type PracticeTab } from "../utils/urls";

const TABS: Array<{ id: PracticeTab; label: string; icon: typeof Globe }> = [
  { id: "hub", label: "Languages (24)", icon: Globe },
  { id: "keymap", label: "Keyboard Map", icon: Keyboard },
  { id: "history", label: "Results & History", icon: History },
];

// Default export: the router lazy-loads this page with plain lazy().
export default function PracticePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const requested = params.get("tab");
  const tab: PracticeTab =
    requested === "keymap" || requested === "history" ? requested : "hub";

  const [prefs, setPrefs] = useState(loadPrefs);
  const [family, setFamily] = useState<"All" | LanguageFamily>("All");
  const [query, setQuery] = useState("");

  const active = getLanguage(prefs.language) ?? LANGUAGES[0];
  const activeLayout = getLayout(active, prefs.layoutId);

  const choose = (languageKey: string, layoutId?: string) => {
    const lang = getLanguage(languageKey) ?? active;
    setPrefs(
      savePrefs({
        language: lang.key,
        layoutId: getLayout(lang, layoutId).id,
      }),
    );
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LANGUAGES.filter((lang) => {
      if (family !== "All" && lang.family !== family) return false;
      if (!q) return true;
      return (
        lang.label.toLowerCase().includes(q) ||
        lang.script.toLowerCase().includes(q) ||
        lang.nativeName.toLowerCase().includes(q) ||
        lang.layouts.some((l) => l.name.toLowerCase().includes(q))
      );
    });
  }, [family, query]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <PracticeFonts />

      {/* Sub-bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <Link
                key={t.id}
                to={practiceTabUrl(t.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                  tab === t.id
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </Link>
            );
          })}
        </div>
        <span className="hidden px-2 text-xs font-medium text-slate-500 md:inline">
          100% in your browser • No login required
        </span>
      </div>

      {tab === "keymap" && (
        <KeyMapExplorer
          language={active}
          layoutId={activeLayout.id}
          onLanguageChange={(key) => choose(key)}
          onLayoutChange={(id) => choose(active.key, id)}
        />
      )}

      {tab === "history" && <HistoryPanel />}

      {tab === "hub" && (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                <Sparkles className="h-3.5 w-3.5" />
                English + all 22 Eighth Schedule languages + Bilingual
              </div>
              <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                Select Your Language & Keyboard Layout
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                No keyboard installation needed. Pick a language and layout to start{" "}
                <strong>Basic & Core Lessons</strong>, inspect the <strong>8-Finger Map</strong>, or run a{" "}
                <strong>Timed Practice</strong>. Government exam mocks live under Typing Exams.
              </p>
            </div>

            <div className="min-w-[280px] rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Currently Active Setup
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-lg font-extrabold text-slate-900">{active.label}</span>
                <span className={`text-xl font-bold text-indigo-800 ${active.fontClass}`}>
                  {active.nativeName}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-600">
                Layout: <strong className="text-slate-900">{activeLayout.name}</strong>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  to={practiceUrl(active.key, "basics", { duration: 0, stage: 1, layout: activeLayout.id })}
                  className="rounded-lg bg-indigo-600 px-2.5 py-2 text-center text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
                >
                  Start Basic Drill
                </Link>
                <Link
                  to={practiceUrl(active.key, "words", { duration: 60, layout: activeLayout.id })}
                  className="rounded-lg border border-indigo-200 bg-white px-2.5 py-2 text-center text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                >
                  Timed Practice
                </Link>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-stretch justify-between gap-3 md:flex-row md:items-center">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {FAMILY_FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFamily(f)}
                  className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                    family === f
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search language, script, layout..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          {filtered.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center text-sm text-slate-500">
              No language matches your search.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((lang) => {
              const isSelected = active.key === lang.key;
              const cardLayoutId = isSelected ? activeLayout.id : lang.layouts[0].id;

              return (
                <div
                  key={lang.key}
                  onClick={() => choose(lang.key, cardLayoutId)}
                  className={`flex cursor-pointer flex-col justify-between rounded-2xl border bg-white p-5 transition-all ${
                    isSelected
                      ? "border-indigo-500 shadow-md ring-2 ring-indigo-500/20"
                      : "border-slate-200 hover:border-indigo-300 hover:shadow-sm"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-slate-900">{lang.label}</h3>
                          {isSelected && <CheckCircle2 className="h-4 w-4 text-indigo-600" />}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                            {lang.script}
                            {lang.extraScripts ? ` + ${lang.extraScripts.join(", ")}` : ""}
                          </span>
                          {lang.rtl && (
                            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-xs font-bold text-amber-700">
                              RTL
                            </span>
                          )}
                        </div>
                      </div>
                      <span className={`text-xl font-bold text-indigo-700 ${lang.fontClass}`}>
                        {lang.nativeName}
                      </span>
                    </div>

                    <div
                      dir={lang.rtl ? "rtl" : "ltr"}
                      className={`mt-3 truncate rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-sm text-slate-700 ${lang.fontClass}`}
                    >
                      {lang.sample}
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                        Keyboard Layouts ({lang.layouts.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {lang.layouts.map((layout) => {
                          const chosen = isSelected && activeLayout.id === layout.id;
                          return (
                            <button
                              key={layout.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                choose(lang.key, layout.id);
                              }}
                              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                                chosen
                                  ? "border-indigo-600 bg-indigo-600 text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
                              }`}
                            >
                              <span>{layout.name}</span>
                              <span
                                className={`rounded px-1 text-xs ${
                                  chosen ? "bg-indigo-500 text-indigo-50" : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {layout.tag}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-1.5 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(practiceUrl(lang.key, "basics", { duration: 0, stage: 1, layout: cardLayoutId }));
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl bg-indigo-50 px-2 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                    >
                      <span>Basic</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        choose(lang.key, cardLayoutId);
                        navigate(practiceTabUrl("keymap"));
                      }}
                      className="flex items-center justify-center rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-bold text-slate-700 transition hover:border-indigo-300"
                    >
                      Key Map
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(practiceUrl(lang.key, "words", { duration: 60, layout: cardLayoutId }));
                      }}
                      className="flex items-center justify-center gap-1 rounded-xl bg-slate-900 px-2 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                    >
                      <span>Timed</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
