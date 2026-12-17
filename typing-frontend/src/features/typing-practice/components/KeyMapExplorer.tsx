import { useEffect, useState } from "react";
import { Info } from "lucide-react";

import {
  ALL_KEYS,
  FINGER_INFO,
  getLayoutMap,
  type KeyDef,
  type KeyLayer,
} from "../data/layouts";
import { getLayout, LANGUAGES, type LanguageInfo } from "../data/languages";
import { charMatchesScript, codePointLabel } from "../utils/text";
import { LAYER_OPTIONS, OnScreenKeyboard } from "./OnScreenKeyboard";

interface Props {
  language: LanguageInfo;
  layoutId: string;
  onLanguageChange: (key: string) => void;
  onLayoutChange: (id: string) => void;
}

export function KeyMapExplorer({
  language,
  layoutId,
  onLanguageChange,
  onLayoutChange,
}: Props) {
  const [layer, setLayer] = useState<KeyLayer>("n");
  const [inspected, setInspected] = useState<KeyDef | null>(null);
  const [pressed, setPressed] = useState<string | null>(null);

  const layout = getLayout(language, layoutId);
  const map = getLayoutMap(layout.id, language.key);

  // Physical keys light up and are inspected as you press them.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const found = ALL_KEYS.find((k) => k.code === e.code);
      if (!found) return;
      setPressed(e.code);
      setInspected(found);
      window.setTimeout(() => setPressed(null), 180);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const mapping = inspected ? map[inspected.code] : null;
  const glyph = mapping ? mapping[layer] || mapping.n : "";
  const scripts = [language.script, ...(language.extraScripts ?? [])];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Interactive Keyboard & 8-Finger Map Explorer
          </h2>
          <p className="text-xs text-slate-500">
            Click a keycap or press keys on your keyboard to inspect Unicode glyphs, finger zones and layout differences.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={language.key}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800"
          >
            {LANGUAGES.map((l) => (
              <option key={l.key} value={l.key}>
                {l.label}
              </option>
            ))}
          </select>

          <select
            value={layout.id}
            onChange={(e) => onLayoutChange(e.target.value)}
            className="rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800"
          >
            {language.layouts.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <div className="flex rounded-xl bg-slate-100 p-1">
            {LAYER_OPTIONS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLayer(l.id)}
                className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                  layer === l.id
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs text-indigo-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <div>
          <strong>
            {language.label} ({language.script}) Orthography Note:
          </strong>{" "}
          {language.scriptNote}
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <OnScreenKeyboard
          size="lg"
          layoutMap={map}
          fontClass={language.fontClass}
          layer={layer}
          showFingerColors
          pressedCode={pressed}
          selectedCode={inspected?.code ?? null}
          onKeyClick={setInspected}
        />

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 border-t border-slate-100 pt-4">
          {Object.entries(FINGER_INFO).map(([code, f]) => (
            <div
              key={code}
              className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
            >
              <span className={`h-2.5 w-2.5 rounded-full ${f.badge}`} />
              <span>{f.name}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        {inspected ? (
          <>
            <div className="flex items-center gap-4">
              <div
                className={`flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-indigo-200 bg-indigo-50 text-3xl font-bold text-indigo-700 ${language.fontClass}`}
              >
                {glyph || "∅"}
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Physical QWERTY Key: {inspected.qwerty} ({inspected.code})
                </div>
                <div className="mt-0.5 text-base font-extrabold text-slate-900">
                  Finger: {FINGER_INFO[inspected.finger].name}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span>
                    Unicode: <code className="font-mono font-bold">{codePointLabel(glyph)}</code>
                  </span>
                  <span>•</span>
                  <span>
                    Normal: <strong className={language.fontClass}>{mapping?.n || "—"}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Shift: <strong className={language.fontClass}>{mapping?.s || "—"}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    AltGr: <strong className={language.fontClass}>{mapping?.a || "—"}</strong>
                  </span>
                </div>
              </div>
            </div>

            <span className="rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-xs text-slate-600">
              Script check: {charMatchesScript(glyph, scripts) ? "Matched ✓" : "Punctuation / Neutral"}
            </span>
          </>
        ) : (
          <div className="text-sm text-slate-500">
            Click any keycap above or press a key to inspect its Unicode glyph and assigned finger.
          </div>
        )}
      </div>
    </div>
  );
}
