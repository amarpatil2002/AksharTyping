import { useEffect, useRef, useState } from "react";
import {
  Cpu,
  Delete,
  Eye,
  EyeOff,
  Hand,
  Keyboard,
  Monitor,
  RotateCcw,
  Timer,
} from "lucide-react";

import { FINGER_INFO, getLayoutMap, type KeyLayer } from "../data/layouts";
import { getLayout, MODE_INFO, type LanguageInfo, type PracticeMode } from "../data/languages";
import { useTypingEngine, type InputMode } from "../hooks/useTypingEngine";
import type { PracticeResult } from "../types";
import { buildResult, formatClock } from "../utils/metrics";
import { loadPrefs, savePrefs } from "../utils/storage";
import { LAYER_OPTIONS, OnScreenKeyboard } from "./OnScreenKeyboard";

interface Props {
  language: LanguageInfo;
  mode: PracticeMode;
  layoutId: string;
  onLayoutChange: (layoutId: string) => void;
  targetText: string;
  title: string;
  subtitle: string;
  /** 0 = untimed */
  durationSeconds: number;
  strict: boolean;
  onComplete: (result: PracticeResult) => void;
}

export function TypingWorkspace({
  language,
  mode,
  layoutId,
  onLayoutChange,
  targetText,
  title,
  subtitle,
  durationSeconds,
  strict,
  onComplete,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cursorRef = useRef<HTMLSpanElement>(null);

  const [inputMode, setInputMode] = useState<InputMode>("virtual");
  const [allowBackspace, setAllowBackspace] = useState(!strict);
  const [showKeyboard, setShowKeyboard] = useState(() => loadPrefs().showKeyboard);
  const [showFingers, setShowFingers] = useState(() => loadPrefs().showFingerColors);
  const [layer, setLayer] = useState<KeyLayer>("n");

  const layout = getLayout(language, layoutId);
  const layoutMap = getLayoutMap(layout.id, language.key);

  const engine = useTypingEngine({
    targetText,
    layoutMap,
    language: language.key,
    inputMode,
    allowBackspace,
    durationSeconds,
    onFinish: (snapshot) => {
      onComplete(
        buildResult({
          ...snapshot,
          mode,
          modeLabel: MODE_INFO[mode].label,
          title,
          langKey: language.key,
          langLabel: language.label,
          script: language.script,
          layoutId: layout.id,
          layoutName: layout.name,
          durationSetting: durationSeconds,
        }),
      );
    },
  });

  useEffect(() => {
    inputRef.current?.focus();
  }, [layoutId, inputMode]);

  // Keep the current character visible in long passages.
  useEffect(() => {
    cursorRef.current?.scrollIntoView({ block: "nearest" });
  }, [engine.typedGraphemes.length]);

  const { metrics, activeHint } = engine;
  const accuracyTone =
    metrics.accuracy >= 94
      ? "text-emerald-600"
      : metrics.accuracy >= 85
        ? "text-amber-600"
        : "text-rose-600";

  return (
    <div className="space-y-4">
      {/* Telemetry */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <Stat label="Net WPM" value={metrics.netWpm} big tone="text-indigo-600" />
            <div className="h-8 w-px bg-slate-200" />
            <Stat label="Gross WPM" value={metrics.grossWpm} />
            <div className="h-8 w-px bg-slate-200" />
            <Stat label="Accuracy" value={`${metrics.accuracy}%`} tone={accuracyTone} />
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <div className="hidden sm:block">
              <Stat label="KDPH" value={metrics.kdph.toLocaleString()} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {durationSeconds > 0 ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-mono text-sm font-bold text-amber-800">
                <Timer className="h-4 w-4" />
                <span>{engine.started ? formatClock(engine.timeLeft) : formatClock(durationSeconds)}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs font-semibold text-slate-600">
                <Timer className="h-3.5 w-3.5" />
                <span>{formatClock(engine.elapsed)} (Untimed)</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                engine.restart();
                inputRef.current?.focus();
              }}
              title="Restart session"
              className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={engine.finish}
              disabled={engine.log.length === 0}
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Finish & View Report
            </button>
          </div>
        </div>

        {/* Live controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1">
              <Keyboard className="h-3.5 w-3.5 text-indigo-600" />
              <span className="font-medium text-slate-500">Layout:</span>
              <select
                value={layout.id}
                onChange={(e) => onLayoutChange(e.target.value)}
                className="cursor-pointer bg-transparent font-bold text-slate-800 focus:outline-none"
              >
                {language.layouts.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setInputMode((m) => (m === "virtual" ? "native" : "virtual"))}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:border-indigo-300"
            >
              {inputMode === "virtual" ? (
                <>
                  <Cpu className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Virtual Key-Mapper</span>
                </>
              ) : (
                <>
                  <Monitor className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Native OS IME</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAllowBackspace((v) => !v)}
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-semibold transition ${
                allowBackspace
                  ? "border-slate-200 bg-white text-slate-700"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <Delete className="h-3.5 w-3.5" />
              <span>{allowBackspace ? "Backspace: ON" : "No Backspace (Strict)"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !showKeyboard;
                setShowKeyboard(next);
                savePrefs({ showKeyboard: next });
              }}
              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-semibold transition ${
                showKeyboard
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {showKeyboard ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              <span>{showKeyboard ? "Hide Keyboard" : "Show Keyboard"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Prompt + input */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <span className="text-xs font-bold text-indigo-600">{title}</span>
            <p className="text-xs text-slate-500">{subtitle}</p>
          </div>

          {activeHint && !engine.finished && (
            <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5">
              <span className="text-xs font-semibold text-indigo-700">Press:</span>
              {activeHint.shift && (
                <kbd className="rounded bg-amber-500 px-2 py-0.5 text-xs font-bold text-white">SHIFT</kbd>
              )}
              {activeHint.alt && (
                <kbd className="rounded bg-purple-600 px-2 py-0.5 text-xs font-bold text-white">ALTGR</kbd>
              )}
              <kbd className="rounded border border-indigo-300 bg-white px-2 py-0.5 font-mono text-xs font-bold text-indigo-900">
                {activeHint.qwerty}
              </kbd>
              <span className={`text-sm font-bold text-indigo-900 ${language.fontClass}`}>
                ({activeHint.char === " " ? "Space" : activeHint.char})
              </span>
              <span className="hidden text-xs text-slate-500 sm:inline">
                • {FINGER_INFO[activeHint.finger].name}
              </span>
            </div>
          )}
        </div>

        <div
          onClick={() => inputRef.current?.focus()}
          dir={language.rtl ? "rtl" : "ltr"}
          className={`flex max-h-[260px] min-h-[125px] cursor-text select-none flex-wrap content-start items-center gap-y-2 overflow-y-auto rounded-2xl border-2 border-slate-200/80 bg-slate-50 p-5 text-2xl leading-relaxed tracking-wide sm:text-3xl ${language.fontClass}`}
        >
          {engine.targetGraphemes.map((grapheme, idx) => {
            const isTyped = idx < engine.typedGraphemes.length;
            const isCurrent = idx === engine.typedGraphemes.length;
            const isCorrect = isTyped && engine.typedGraphemes[idx] === grapheme;

            let tone = "text-slate-400";
            if (isTyped) {
              tone = isCorrect
                ? "rounded bg-emerald-50/90 px-0.5 text-emerald-700"
                : "rounded bg-rose-100 px-0.5 text-rose-700 underline decoration-rose-500";
            } else if (isCurrent) {
              tone = "rounded border-b-2 border-indigo-600 bg-indigo-100/90 px-0.5 text-indigo-950";
            }

            return (
              <span key={idx} ref={isCurrent ? cursorRef : undefined} className={tone}>
                {grapheme === " " ? "\u00A0" : grapheme}
              </span>
            );
          })}
        </div>

        <div className="mt-4">
          <input
            ref={inputRef}
            type="text"
            value={engine.typed}
            onKeyDown={engine.handleKeyDown}
            onChange={engine.handleNativeChange}
            dir={language.rtl ? "rtl" : "ltr"}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={
              inputMode === "virtual"
                ? "Start typing on your physical QWERTY keyboard (auto-mapped to the selected layout)..."
                : "Type using your OS Indic keyboard..."
            }
            className={`w-full rounded-xl border-2 border-indigo-300 bg-white px-4 py-3.5 text-xl shadow-inner focus:border-indigo-600 focus:outline-none ${language.fontClass}`}
          />
        </div>
      </div>

      {/* Guide keyboard */}
      {showKeyboard && (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-700">Layer View:</span>
              {LAYER_OPTIONS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayer(l.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    layer === l.id
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !showFingers;
                setShowFingers(next);
                savePrefs({ showFingerColors: next });
              }}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700"
            >
              <Hand className="h-3.5 w-3.5" />
              <span>{showFingers ? "Hide Finger Colors" : "Show Finger Colors"}</span>
            </button>
          </div>

          <OnScreenKeyboard
            layoutMap={layoutMap}
            fontClass={language.fontClass}
            layer={layer}
            showFingerColors={showFingers}
            activeHint={activeHint}
            pressedCode={engine.pressedCode}
          />
        </div>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  big,
  tone = "text-slate-800",
}: {
  label: string;
  value: string | number;
  big?: boolean;
  tone?: string;
}) {
  return (
    <div>
      <div className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</div>
      <div className={`${big ? "text-2xl font-black" : "text-xl font-bold"} ${tone}`}>{value}</div>
    </div>
  );
}
