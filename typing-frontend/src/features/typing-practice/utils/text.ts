import {
  ALL_KEYS,
  EN_QWERTY_MAP,
  type LayoutMap,
} from "../data/layouts";
import type { KeyHint } from "../types";

export function splitGraphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

export const LATIN_RE = /[A-Za-z0-9.,;:'"!?-]/;

/** Which key (and modifiers) produces `targetChar` on the given layout. */
export function findKeyHintForChar(
  targetChar: string,
  layoutMap: LayoutMap,
  languageKey: string,
): KeyHint | null {
  if (!targetChar) return null;
  if (targetChar === " ") {
    return { code: "Space", qwerty: "SPACE", shift: false, alt: false, finger: "TH", char: " " };
  }

  const map =
    languageKey === "bilingual" && LATIN_RE.test(targetChar)
      ? EN_QWERTY_MAP
      : layoutMap;
  const first = Array.from(targetChar)[0];

  for (const key of ALL_KEYS) {
    const mapping = map[key.code];
    if (!mapping) continue;
    const layers: Array<["n" | "s" | "a", string]> = [
      ["n", mapping.n],
      ["s", mapping.s],
      ["a", mapping.a],
    ];
    for (const [layer, value] of layers) {
      if (value && (value === targetChar || value === first)) {
        return {
          code: key.code,
          qwerty: key.qwerty,
          shift: layer === "s",
          alt: layer === "a",
          finger: key.finger,
          char: value,
        };
      }
    }
  }
  return null;
}

const SCRIPT_REGEX: Record<string, RegExp> = {
  LATIN: /\p{Script_Extensions=Latin}/u,
  DEVANAGARI: /\p{Script_Extensions=Devanagari}/u,
  BENGALI: /\p{Script_Extensions=Bengali}/u,
  GUJARATI: /\p{Script_Extensions=Gujarati}/u,
  GURMUKHI: /\p{Script_Extensions=Gurmukhi}/u,
  KANNADA: /\p{Script_Extensions=Kannada}/u,
  MALAYALAM: /\p{Script_Extensions=Malayalam}/u,
  ODIA: /\p{Script_Extensions=Oriya}/u,
  TAMIL: /\p{Script_Extensions=Tamil}/u,
  TELUGU: /\p{Script_Extensions=Telugu}/u,
  PERSOARABIC: /\p{Script_Extensions=Arabic}/u,
  MEETEIMAYEK: /\p{Script_Extensions=Meetei_Mayek}/u,
  OLCHIKI: /\p{Script_Extensions=Ol_Chiki}/u,
};

export function charMatchesScript(
  char: string,
  scripts: string[],
): boolean {
  if (!char) return false;
  return scripts.some((s) => {
    const key = s.toUpperCase().replace(/[^A-Z]/g, "");
    return SCRIPT_REGEX[key]?.test(char) ?? false;
  });
}

export function codePointLabel(char: string): string {
  if (!char) return "—";
  return `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")}`;
}
