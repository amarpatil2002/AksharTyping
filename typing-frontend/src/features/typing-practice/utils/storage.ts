import type { PracticeResult } from "../types";

// Everything the practice feature stores lives in the browser only.
const HISTORY_KEY = "akshar_practice_history_v2";
const PREFS_KEY = "akshar_practice_prefs_v1";
const MAX_HISTORY = 10;

export interface PracticePrefs {
  language: string;
  layoutId: string | null;
  showKeyboard: boolean;
  showFingerColors: boolean;
}

const DEFAULT_PREFS: PracticePrefs = {
  language: "hindi",
  layoutId: null,
  showKeyboard: true,
  showFingerColors: true,
};

export function loadHistory(): PracticeResult[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as PracticeResult[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistory(items: PracticeResult[]) {
  try {
    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(items.slice(0, MAX_HISTORY)),
    );
  } catch {
    // Storage full or blocked: practice still works, history is skipped.
  }
}

export function saveResult(result: PracticeResult) {
  writeHistory([result, ...loadHistory()]);
}

export function clearHistory() {
  writeHistory([]);
}

export function loadPrefs(): PracticePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? { ...DEFAULT_PREFS, ...JSON.parse(raw) } : DEFAULT_PREFS;
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(patch: Partial<PracticePrefs>): PracticePrefs {
  const next = { ...loadPrefs(), ...patch };
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
