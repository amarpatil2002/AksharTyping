import {
  FINGER_INFO,
  KEYBOARD_ROWS,
  type KeyDef,
  type KeyLayer,
  type LayoutMap,
} from "../data/layouts";
import type { KeyHint } from "../types";

interface Props {
  layoutMap: LayoutMap;
  fontClass: string;
  layer: KeyLayer;
  showFingerColors: boolean;
  size?: "sm" | "lg";
  activeHint?: KeyHint | null;
  pressedCode?: string | null;
  selectedCode?: string | null;
  onKeyClick?: (key: KeyDef) => void;
}

export function OnScreenKeyboard({
  layoutMap,
  fontClass,
  layer,
  showFingerColors,
  size = "sm",
  activeHint,
  pressedCode,
  selectedCode,
  onKeyClick,
}: Props) {
  const large = size === "lg";

  return (
    <div className={`select-none space-y-1.5 ${large ? "min-w-[740px]" : "min-w-[690px]"}`}>
      {KEYBOARD_ROWS.map((row, rowIndex) => (
        <div
          key={rowIndex}
          className={`flex justify-center ${large ? "gap-1.5" : "gap-1"}`}
          style={{ paddingLeft: `${rowIndex * (large ? 16 : 14)}px` }}
        >
          {row.map((key) => {
            const mapping = layoutMap[key.code] ?? { n: "", s: "", a: "" };
            const isNext = activeHint?.code === key.code;
            const isPressed = pressedCode === key.code;
            const isSelected = selectedCode === key.code;
            const glyph =
              activeHint?.shift && isNext ? mapping.s : mapping[layer] || mapping.n;

            const tone =
              isNext || isSelected
                ? "scale-105 border-indigo-700 bg-indigo-600 text-white shadow-md ring-2 ring-indigo-400/50"
                : isPressed
                  ? "scale-95 border-slate-900 bg-slate-800 text-white"
                  : showFingerColors
                    ? FINGER_INFO[key.finger].color
                    : "border-slate-200 bg-slate-50 text-slate-700";

            const Tag = onKeyClick ? "button" : "div";
            return (
              <Tag
                key={key.code}
                {...(onKeyClick
                  ? { type: "button" as const, onClick: () => onKeyClick(key) }
                  : {})}
                className={`relative flex flex-col justify-between border p-1 transition-all ${
                  large ? "h-14 w-14 rounded-xl p-1.5" : "h-11 w-12 rounded-lg"
                } ${tone}`}
              >
                <div className="flex w-full justify-between font-mono text-[10px] leading-none opacity-70">
                  <span>{key.qwerty}</span>
                  <span className={fontClass}>{mapping.s}</span>
                </div>
                <div
                  className={`w-full text-center font-bold leading-none ${
                    large ? "text-lg" : "text-sm"
                  } ${fontClass}`}
                >
                  {glyph}
                </div>
                {key.home && (
                  <span
                    className={`absolute bottom-0.5 left-1/2 h-0.5 w-3 -translate-x-1/2 rounded-full ${
                      isNext || isSelected ? "bg-white" : "bg-slate-500"
                    }`}
                  />
                )}
              </Tag>
            );
          })}
        </div>
      ))}

      <div className="flex items-center justify-center gap-2 pt-1">
        <div
          className={`flex h-9 items-center justify-center rounded-lg border px-4 text-xs font-bold transition-all ${
            activeHint?.shift
              ? "scale-105 border-amber-600 bg-amber-500 text-white"
              : "border-slate-200 bg-slate-100 text-slate-500"
          }`}
        >
          SHIFT
        </div>
        <div
          className={`flex h-9 items-center justify-center rounded-lg border text-xs font-bold transition-all ${
            large ? "w-80" : "w-72"
          } ${
            activeHint?.code === "Space"
              ? "scale-105 border-indigo-700 bg-indigo-600 text-white"
              : "border-slate-200 bg-slate-100 text-slate-500"
          }`}
        >
          SPACEBAR
        </div>
        <div
          className={`flex h-9 items-center justify-center rounded-lg border px-4 text-xs font-bold transition-all ${
            activeHint?.alt
              ? "scale-105 border-purple-700 bg-purple-600 text-white"
              : "border-slate-200 bg-slate-100 text-slate-500"
          }`}
        >
          ALTGR
        </div>
      </div>
    </div>
  );
}

export const LAYER_OPTIONS: Array<{ id: KeyLayer; label: string }> = [
  { id: "n", label: "Normal" },
  { id: "s", label: "Shift" },
  { id: "a", label: "AltGr" },
];
