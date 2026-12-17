import type {
  KeystrokeEntry,
  LiveMetrics,
  MissedPair,
  PracticeResult,
  TimelinePoint,
} from "../types";
import type { PracticeMode } from "../data/languages";

/** `minSeconds` keeps the live numbers calm during the first seconds. */
export function computeMetrics(
  log: KeystrokeEntry[],
  elapsedSeconds: number,
  minSeconds = 1,
): LiveMetrics {
  const totalTyped = log.length;
  const correctCount = log.filter((k) => k.correct).length;
  const errorCount = totalTyped - correctCount;
  const minutes = Math.max(elapsedSeconds, minSeconds) / 60;
  const grossWpm = totalTyped > 0 ? Math.round(totalTyped / 5 / minutes) : 0;
  const netWpm =
    totalTyped > 0 ? Math.max(0, Math.round(grossWpm - errorCount / minutes)) : 0;
  const accuracy =
    totalTyped > 0 ? Math.round((correctCount / totalTyped) * 100) : 100;
  const kdph = totalTyped > 0 ? Math.round(totalTyped * (60 / minutes)) : 0;
  return { totalTyped, correctCount, errorCount, grossWpm, netWpm, accuracy, kdph };
}

export function summariseMisses(log: KeystrokeEntry[]): {
  missed: MissedPair[];
  weakChars: string[];
} {
  const pairs = new Map<string, MissedPair>();
  for (const entry of log) {
    if (entry.correct || !entry.expected || entry.expected === " ") continue;
    const key = `${entry.expected}→${entry.actual || "∅"}`;
    const found = pairs.get(key);
    if (found) found.count += 1;
    else pairs.set(key, { expected: entry.expected, actual: entry.actual, count: 1 });
  }
  const missed = [...pairs.values()].sort((a, b) => b.count - a.count);
  return { missed, weakChars: Array.from(new Set(missed.map((m) => m.expected))) };
}

export function starsFor(metrics: LiveMetrics): 1 | 2 | 3 {
  if (metrics.accuracy >= 95 && metrics.netWpm >= 20) return 3;
  if (metrics.accuracy >= 85 && metrics.netWpm >= 12) return 2;
  return 1;
}

export function buildResult(args: {
  log: KeystrokeEntry[];
  backspaces: number;
  elapsedSeconds: number;
  timeline: TimelinePoint[];
  mode: PracticeMode;
  modeLabel: string;
  title: string;
  langKey: string;
  langLabel: string;
  script: string;
  layoutId: string;
  layoutName: string;
  durationSetting: number;
}): PracticeResult {
  const metrics = computeMetrics(args.log, args.elapsedSeconds);
  const { missed, weakChars } = summariseMisses(args.log);
  return {
    id: `prc_${Date.now()}`,
    createdAt: Date.now(),
    mode: args.mode,
    modeLabel: args.modeLabel,
    title: args.title,
    langKey: args.langKey,
    langLabel: args.langLabel,
    script: args.script,
    layoutId: args.layoutId,
    layoutName: args.layoutName,
    ...metrics,
    backspaceCount: args.backspaces,
    elapsedSeconds: args.elapsedSeconds,
    durationSetting: args.durationSetting,
    stars: starsFor(metrics),
    missed,
    weakChars,
    timeline:
      args.timeline.length > 0
        ? args.timeline
        : [{ sec: Math.max(1, args.elapsedSeconds), wpm: metrics.netWpm }],
  };
}

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
