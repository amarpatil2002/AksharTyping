import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";

import { ALL_KEYS, EN_QWERTY_MAP, type LayoutMap } from "../data/layouts";
import type {
  EngineSnapshot,
  KeyHint,
  KeystrokeEntry,
  TimelinePoint,
} from "../types";
import { computeMetrics } from "../utils/metrics";
import { findKeyHintForChar, LATIN_RE, splitGraphemes } from "../utils/text";

export type InputMode = "virtual" | "native";

interface Options {
  targetText: string;
  layoutMap: LayoutMap;
  language: string;
  inputMode: InputMode;
  allowBackspace: boolean;
  /** 0 = untimed. */
  durationSeconds: number;
  onFinish: (snapshot: EngineSnapshot) => void;
}

/**
 * Self-contained typing engine: maps physical keys through the selected
 * layout (or reads native IME input), logs every keystroke and runs the timer.
 * Nothing here talks to a server.
 */
export function useTypingEngine(opts: Options) {
  const {
    targetText,
    layoutMap,
    language,
    inputMode,
    allowBackspace,
    durationSeconds,
    onFinish,
  } = opts;

  const targetGraphemes = useMemo(() => splitGraphemes(targetText), [targetText]);

  const [typed, setTyped] = useState("");
  const [log, setLog] = useState<KeystrokeEntry[]>([]);
  const [backspaces, setBackspaces] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [timeline, setTimeline] = useState<TimelinePoint[]>([]);
  const [finished, setFinished] = useState(false);
  const [pressedCode, setPressedCode] = useState<string | null>(null);

  const finishedRef = useRef(false);
  const latest = useRef({ log, backspaces, startedAt, timeline, onFinish });
  latest.current = { log, backspaces, startedAt, timeline, onFinish };

  const finish = useCallback(() => {
    const cur = latest.current;
    if (finishedRef.current || !cur.startedAt || cur.log.length === 0) return;
    finishedRef.current = true;
    const raw = (Date.now() - cur.startedAt) / 1000;
    const bounded = durationSeconds > 0 ? Math.min(raw, durationSeconds) : raw;
    setFinished(true);
    cur.onFinish({
      log: cur.log,
      backspaces: cur.backspaces,
      elapsedSeconds: Math.max(1, Math.round(bounded)),
      timeline: cur.timeline,
    });
  }, [durationSeconds]);

  // Clock + 5 second speed snapshots.
  useEffect(() => {
    if (!startedAt || finished) return;
    const id = window.setInterval(() => {
      const secs = Math.floor((Date.now() - startedAt) / 1000);
      setElapsed(secs);
      if (secs > 0 && secs % 5 === 0) {
        const wpm = Math.round(latest.current.log.length / 5 / (secs / 60));
        setTimeline((prev) =>
          prev[prev.length - 1]?.sec === secs ? prev : [...prev, { sec: secs, wpm }],
        );
      }
      if (durationSeconds > 0 && secs >= durationSeconds) {
        window.clearInterval(id);
        finish();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [startedAt, finished, durationSeconds, finish]);

  const flashKey = (code: string) => {
    setPressedCode(code);
    window.setTimeout(() => setPressedCode(null), 150);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (finished) {
      e.preventDefault();
      return;
    }
    // On Windows AltGr is reported as Ctrl+Alt, so only block real shortcuts.
    const altGr = e.getModifierState("AltGraph") || e.altKey;
    if ((e.ctrlKey || e.metaKey) && !altGr) return;

    flashKey(e.code);

    if (e.key === "Backspace") {
      if (!allowBackspace) {
        e.preventDefault();
        return;
      }
      setBackspaces((b) => b + 1);
      if (inputMode === "virtual") {
        e.preventDefault();
        setTyped((prev) => splitGraphemesDropLast(prev));
      }
      return;
    }

    if (inputMode === "native") return;

    const isSpace = e.code === "Space";
    const keyDef = ALL_KEYS.find((k) => k.code === e.code);
    if (!isSpace && !keyDef) return;
    e.preventDefault();

    if (!startedAt) setStartedAt(Date.now());

    const typedGraphemes = splitGraphemes(typed);
    const index = typedGraphemes.length;
    const expected = targetGraphemes[index] ?? "";

    const useLatin = language === "bilingual" && LATIN_RE.test(expected);
    const map = useLatin ? EN_QWERTY_MAP : layoutMap;

    let mapped = " ";
    if (!isSpace) {
      const entry = map[e.code];
      if (!entry) return;
      if (altGr && entry.a) mapped = entry.a;
      else if (e.shiftKey && entry.s) mapped = entry.s;
      else mapped = entry.n;
    }
    if (!mapped) return;

    const nextTyped = typed + mapped;
    const nextGraphemes = splitGraphemes(nextTyped);
    const produced = nextGraphemes[nextGraphemes.length - 1];

    const exact = produced === expected;
    // A half-typed conjunct (क of क्ष) is not an error yet.
    const partial =
      expected.length > 1 &&
      expected.startsWith(produced) &&
      nextGraphemes.length - 1 === index;

    setLog((prev) => [
      ...prev,
      {
        expected,
        actual: produced,
        correct: exact || partial,
        keyCode: e.code,
        timestamp: Date.now(),
      },
    ]);
    setTyped(nextTyped);

    if (nextGraphemes.length >= targetGraphemes.length && !partial) {
      window.setTimeout(finish, 150);
    }
  };

  const handleNativeChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (inputMode !== "native" || finished) return;
    const value = e.target.value;
    if (!startedAt && value.length > 0) setStartedAt(Date.now());

    const prevLen = splitGraphemes(typed).length;
    const nextGraphemes = splitGraphemes(value);
    if (nextGraphemes.length > prevLen) {
      const idx = nextGraphemes.length - 1;
      const expected = targetGraphemes[idx] ?? "";
      const actual = nextGraphemes[idx] ?? "";
      const hint = findKeyHintForChar(expected, layoutMap, language);
      setLog((prev) => [
        ...prev,
        {
          expected,
          actual,
          correct: expected === actual,
          keyCode: hint?.code ?? null,
          timestamp: Date.now(),
        },
      ]);
    }
    setTyped(value);
    if (nextGraphemes.length >= targetGraphemes.length) {
      window.setTimeout(finish, 150);
    }
  };

  const restart = useCallback(() => {
    finishedRef.current = false;
    setTyped("");
    setLog([]);
    setBackspaces(0);
    setStartedAt(null);
    setElapsed(0);
    setTimeline([]);
    setFinished(false);
  }, []);

  const typedGraphemes = useMemo(() => splitGraphemes(typed), [typed]);

  // Next code point the learner has to produce (handles half-typed conjuncts).
  const nextCodePoint = useMemo(() => {
    const next = targetGraphemes[typedGraphemes.length];
    if (!next) return "";
    const lastIdx = typedGraphemes.length - 1;
    const partial = typedGraphemes[lastIdx];
    const target = targetGraphemes[lastIdx];
    if (lastIdx >= 0 && target && target !== partial && target.startsWith(partial)) {
      return Array.from(target)[Array.from(partial).length] ?? "";
    }
    return Array.from(next)[0] ?? "";
  }, [targetGraphemes, typedGraphemes]);

  const activeHint: KeyHint | null = useMemo(
    () => findKeyHintForChar(nextCodePoint, layoutMap, language),
    [nextCodePoint, layoutMap, language],
  );

  const metrics = useMemo(() => computeMetrics(log, elapsed, 3), [log, elapsed]);
  const timeLeft = durationSeconds > 0 ? Math.max(0, durationSeconds - elapsed) : 0;

  return {
    typed,
    typedGraphemes,
    targetGraphemes,
    log,
    metrics,
    elapsed,
    timeLeft,
    finished,
    started: startedAt !== null,
    backspaces,
    pressedCode,
    activeHint,
    handleKeyDown,
    handleNativeChange,
    restart,
    finish,
  };
}

function splitGraphemesDropLast(text: string): string {
  const parts = splitGraphemes(text);
  // Remove the last code point so half-typed conjuncts can be corrected one key at a time.
  if (parts.length === 0) return "";
  const last = Array.from(parts[parts.length - 1]);
  last.pop();
  return parts.slice(0, -1).join("") + last.join("");
}
