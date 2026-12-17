import { useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Target } from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { buildPracticeText, buildRecoveryDrill, getStages } from "../data/content";
import {
  DURATION_OPTIONS,
  LANGUAGES,
  MODE_INFO,
  MODE_ORDER,
  getLanguage,
  getLayout,
  isPracticeMode,
  type LanguageInfo,
  type PracticeMode,
} from "../data/languages";
import { PracticeFonts } from "../components/PracticeFonts";
import { ResultPanel } from "../components/ResultPanel";
import { TypingWorkspace } from "../components/TypingWorkspace";
import type { PracticeResult } from "../types";
import { loadPrefs, saveResult, savePrefs } from "../utils/storage";
import { practiceTabUrl, practiceUrl } from "../utils/urls";

// Named export: the router lazy-loads this with lazyNamed().
export function PracticeWorkspacePage() {
  const { language: languageParam, mode: modeParam } = useParams();
  const language = getLanguage(languageParam);

  if (!language || !isPracticeMode(modeParam)) {
    return <Navigate to={ROUTES.practice} replace />;
  }
  return <PracticeSession language={language} mode={modeParam} />;
}

export default PracticeWorkspacePage;

function PracticeSession({
  language,
  mode,
}: {
  language: LanguageInfo;
  mode: PracticeMode;
}) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const layout = getLayout(language, params.get("layout") ?? loadPrefs().layoutId);
  const stages = getStages(language.key);
  const stage = Math.min(Math.max(Number(params.get("stage")) || 1, 1), stages.length);

  const rawDuration = params.get("duration");
  const parsedDuration = rawDuration === null ? NaN : Number(rawDuration);
  const duration =
    Number.isFinite(parsedDuration) && parsedDuration >= 0
      ? Math.min(parsedDuration, 3600)
      : MODE_INFO[mode].defaultDuration;

  const [strict, setStrict] = useState(false);
  const [seed, setSeed] = useState(1);
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [drillText, setDrillText] = useState<string | null>(null);

  const built = useMemo(
    () => buildPracticeText({ language: language.key, mode, stage, durationSeconds: duration, seed }),
    [language.key, mode, stage, duration, seed],
  );

  const target = drillText ?? built.text;
  const title = drillText ? "Weak-Key Recovery Drill" : built.title;
  const subtitle = drillText ? "Focus on accuracy first" : built.subtitle;

  const patchParams = (patch: Record<string, string | null>) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === null) next.delete(k);
          else next.set(k, v);
        }
        return next;
      },
      { replace: true },
    );
  };

  const resetSession = () => {
    setResult(null);
    setDrillText(null);
    setSeed((s) => s + 1);
  };

  const handleLayoutChange = (layoutId: string) => {
    savePrefs({ language: language.key, layoutId });
    patchParams({ layout: layoutId });
  };

  const handleComplete = (finished: PracticeResult) => {
    saveResult(finished);
    setResult(finished);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const sessionKey = [language.key, mode, stage, duration, seed, strict, drillText ? "drill" : "std"].join("|");

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <PracticeFonts />

      {/* Header */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to={practiceTabUrl("hub")}
              className="mb-1 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All languages
            </Link>
            <h2 className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-slate-900">
              <span>{MODE_INFO[mode].label}:</span>
              <span className={`text-indigo-700 ${language.fontClass}`}>
                {language.label} ({language.nativeName})
              </span>
            </h2>
            <p className="text-xs text-slate-500">{MODE_INFO[mode].desc}</p>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-500" htmlFor="practice-language">
              Language:
            </label>
            <select
              id="practice-language"
              value={language.key}
              onChange={(e) => {
                const next = getLanguage(e.target.value);
                if (!next) return;
                savePrefs({ language: next.key, layoutId: next.layouts[0].id });
                navigate(
                  practiceUrl(next.key, mode, {
                    duration,
                    stage,
                    layout: next.layouts[0].id,
                  }),
                );
                resetSession();
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              {LANGUAGES.map((l) => (
                <option key={l.key} value={l.key}>
                  {l.label} ({l.script})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
          {MODE_ORDER.map((m) => (
            <Link
              key={m}
              to={practiceUrl(language.key, m, {
                duration: MODE_INFO[m].defaultDuration,
                stage: 1,
                layout: layout.id,
              })}
              onClick={() => {
                setResult(null);
                setDrillText(null);
                setSeed((s) => s + 1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                m === mode
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {MODE_INFO[m].label}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="space-y-2 lg:col-span-3">
          {mode === "basics" ? (
            <>
              <div className="px-1 text-xs font-bold uppercase tracking-wider text-slate-400">
                Progressive Stages
              </div>
              {stages.map((st) => {
                const current = !drillText && stage === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setResult(null);
                      setDrillText(null);
                      setSeed((s) => s + 1);
                      patchParams({ stage: String(st.id) });
                    }}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      current
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                        : "border-slate-200 bg-white text-slate-800 hover:border-indigo-300"
                    }`}
                  >
                    <div className={`text-xs font-bold ${language.fontClass}`}>{st.title}</div>
                    <div
                      className={`mt-1 text-xs ${current ? "text-indigo-100" : "text-slate-500"} ${language.fontClass}`}
                    >
                      {st.desc}
                    </div>
                  </button>
                );
              })}
            </>
          ) : (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Test Duration
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DURATION_OPTIONS.map((d) => (
                    <button
                      key={d.sec}
                      type="button"
                      onClick={() => {
                        setResult(null);
                        setDrillText(null);
                        setSeed((s) => s + 1);
                        patchParams({ duration: String(d.sec) });
                      }}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        duration === d.sec
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Rules
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { strict: false, label: "Standard", sub: "Backspace allowed" },
                    { strict: true, label: "Strict", sub: "No backspace" },
                  ].map((r) => (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => setStrict(r.strict)}
                      className={`rounded-xl border p-2 text-left transition ${
                        strict === r.strict
                          ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <div className="text-xs font-bold">{r.label}</div>
                      <div className="text-xs text-slate-500">{r.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={resetSession}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                New passage
              </button>
            </div>
          )}

          {drillText && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-amber-900">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Target className="h-3.5 w-3.5" />
                Weak-Key Recovery Drill
              </div>
              <p className="mt-1 text-xs text-amber-800">
                Generated automatically from your missed characters.
              </p>
            </div>
          )}
        </aside>

        {/* Main */}
        <div className="space-y-5 lg:col-span-9">
          {result && (
            <ResultPanel
              result={result}
              onRetry={() => {
                setResult(null);
                setSeed((s) => s + 1);
              }}
              onNext={
                mode === "basics" && !drillText && stage < stages.length
                  ? () => {
                      setResult(null);
                      setSeed((s) => s + 1);
                      patchParams({ stage: String(stage + 1) });
                    }
                  : undefined
              }
              onPracticeMissed={() => {
                const drill = buildRecoveryDrill(result.weakChars);
                if (!drill) return;
                setDrillText(drill);
                setResult(null);
              }}
            />
          )}

          {result ? (
            <div className="text-right text-xs">
              <Link
                to={practiceTabUrl("history")}
                className="font-bold text-indigo-600 hover:text-indigo-800"
              >
                View full practice history →
              </Link>
            </div>
          ) : (
            <TypingWorkspace
              key={sessionKey}
              language={language}
              mode={mode}
              layoutId={layout.id}
              onLayoutChange={handleLayoutChange}
              targetText={target}
              title={title}
              subtitle={subtitle}
              durationSeconds={drillText ? 0 : duration}
              strict={strict}
              onComplete={handleComplete}
            />
          )}
        </div>
      </div>
    </div>
  );
}
