import type { PracticeMode } from "./data/languages";

export interface KeystrokeEntry {
  expected: string;
  actual: string;
  correct: boolean;
  keyCode: string | null;
  timestamp: number;
}

export interface TimelinePoint {
  sec: number;
  wpm: number;
}

export interface MissedPair {
  expected: string;
  actual: string;
  count: number;
}

export interface LiveMetrics {
  totalTyped: number;
  correctCount: number;
  errorCount: number;
  grossWpm: number;
  netWpm: number;
  accuracy: number;
  kdph: number;
}

export interface PracticeResult extends LiveMetrics {
  id: string;
  createdAt: number;
  mode: PracticeMode;
  modeLabel: string;
  title: string;
  langKey: string;
  langLabel: string;
  script: string;
  layoutId: string;
  layoutName: string;
  backspaceCount: number;
  elapsedSeconds: number;
  durationSetting: number;
  stars: 1 | 2 | 3;
  missed: MissedPair[];
  weakChars: string[];
  timeline: TimelinePoint[];
}

export interface EngineSnapshot {
  log: KeystrokeEntry[];
  backspaces: number;
  elapsedSeconds: number;
  timeline: TimelinePoint[];
}

export interface KeyHint {
  code: string;
  qwerty: string;
  shift: boolean;
  alt: boolean;
  finger: import("./data/layouts").FingerId;
  char: string;
}
