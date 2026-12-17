import { ROUTES } from "../../../app/config/routes";
import type { PracticeMode } from "../data/languages";

/** Builds a practice session URL with optional keyboard layout. */
export function practiceUrl(
  language: string,
  mode: PracticeMode,
  opts: { duration?: number; stage?: number; layout?: string | null } = {},
): string {
  const base = ROUTES.practiceSession(
    language,
    mode,
    opts.duration ?? 60,
    mode === "basics" ? (opts.stage ?? 1) : undefined,
  );
  return opts.layout ? `${base}&layout=${encodeURIComponent(opts.layout)}` : base;
}

export type PracticeTab = "hub" | "keymap" | "history";

export const practiceTabUrl = (tab: PracticeTab) =>
  tab === "hub" ? ROUTES.practice : `${ROUTES.practice}?tab=${tab}`;
