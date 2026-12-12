import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  CheckCircle2,
  Clock3,
  Columns2,
  Eye,
  EyeOff,
  FileText,
  Highlighter,
  Keyboard,
  Maximize2,
  Minimize2,
  RotateCcw,
  Rows2,
  Send,
  ShieldAlert,
  Volume2,
  VolumeX,
} from "lucide-react";

import { ROUTES } from "../../../app/config/routes";
import { getAccessToken, getApiErrorMessage } from "../../../shared/api/axios";
import { ErrorState, LoadingState } from "../components/AsyncState";
import { useAsyncData } from "../hooks/useAsyncData";
import {
  profileApi,
  type PersonalProfile,
} from "../../profile/services/profileApi";
import { typingExamApi } from "../services/typingExamApi";
import type {
  SubmitAttemptResponse,
  TypingInputEvent,
} from "../types/typingExam.types";
import { countWords, formatDuration, formatLanguage } from "../utils/format";

type NavigationState = {
  attemptId?: string;
  durationSeconds?: number;
  startedAt?: string;
  isDemo?: boolean;
  userName?: string;
  guestName?: string;
  user?: { name?: string };
};

// One entry per completed minute: the text typed at that exact moment.
type TimelineEntry = { elapsedMs: number; typedText: string };
type FontKey = "sans" | "serif" | "mono" | "alt";
type ThemeKey = "blue" | "light" | "sepia" | "dark";
type LayoutMode = "horizontal" | "vertical";
type SplitRatio = "50:50" | "60:40";

const MINUTE_MS = 60_000;
const MAX_INPUT_EVENTS = 100_000;
// When the candidate submits between two minute marks, also send one last
// snapshot at the submit moment. Set to false to send minute marks only.
const INCLUDE_FINAL_PARTIAL_SNAPSHOT = true;

// Works out what one edit changed: start/end are offsets in the OLD text,
// like the browser's beforeinput range. The caret position resolves repeated
// letters (typing "l" inside "ll") to the exact place.
function diffEdit(prev: string, next: string, selectionAfter: number) {
  const max = Math.min(prev.length, next.length);
  let prefix = 0;
  while (prefix < max && prev.charCodeAt(prefix) === next.charCodeAt(prefix)) {
    prefix++;
  }
  let suffix = 0;
  while (
    suffix < max - prefix &&
    prev.charCodeAt(prev.length - 1 - suffix) ===
      next.charCodeAt(next.length - 1 - suffix)
  ) {
    suffix++;
  }
  const insertedLength = next.length - prefix - suffix;
  const deletedLength = prev.length - prefix - suffix;

  const caretStart = selectionAfter - insertedLength;
  if (caretStart >= 0 && caretStart + deletedLength <= prev.length) {
    const candidate =
      prev.slice(0, caretStart) +
      next.slice(caretStart, caretStart + insertedLength) +
      prev.slice(caretStart + deletedLength);
    if (candidate === next) {
      return {
        start: caretStart,
        end: caretStart + deletedLength,
        inserted: next.slice(caretStart, caretStart + insertedLength),
        deleted: prev.slice(caretStart, caretStart + deletedLength),
      };
    }
  }
  return {
    start: prefix,
    end: prefix + deletedLength,
    inserted: next.slice(prefix, prefix + insertedLength),
    deleted: prev.slice(prefix, prefix + deletedLength),
  };
}

const cleanLabel = (value?: string | null) => (value ?? "").replace(/_/g, " ");

// ---------------------------------------------------------------------------
// Fonts. Inline font-family is used (not Tailwind classes) so global CSS can't
// override it, and each stack carries a Devanagari font so Hindi/Marathi
// actually change when the option changes.
// ---------------------------------------------------------------------------
const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700" +
  "&family=Merriweather:wght@400;700&family=JetBrains+Mono:wght@400;500;700" +
  "&family=Noto+Sans+Devanagari:wght@400;500;700" +
  "&family=Noto+Serif+Devanagari:wght@400;500;700" +
  "&family=Mukta:wght@400;500;700&display=swap";

type FontOption = { key: FontKey; label: string; stack: string };

const LATIN_FONTS: FontOption[] = [
  {
    key: "sans",
    label: "Sans serif",
    stack: `"Inter", system-ui, -apple-system, "Segoe UI", sans-serif`,
  },
  {
    key: "serif",
    label: "Serif",
    stack: `"Merriweather", Georgia, "Times New Roman", serif`,
  },
  {
    key: "mono",
    label: "Monospace",
    stack: `"JetBrains Mono", "Courier New", monospace`,
  },
];

const INDIC_FONTS: FontOption[] = [
  {
    key: "sans",
    label: "Noto Sans",
    stack: `"Noto Sans Devanagari", "Nirmala UI", "Mangal", sans-serif`,
  },
  {
    key: "serif",
    label: "Noto Serif",
    stack: `"Noto Serif Devanagari", "Nirmala UI", "Mangal", serif`,
  },
  {
    key: "alt",
    label: "Mukta",
    stack: `"Mukta", "Noto Sans Devanagari", "Nirmala UI", sans-serif`,
  },
];

// ---------------------------------------------------------------------------
// Theme tokens. "blue" is the platform theme.
// ---------------------------------------------------------------------------
type ThemeTokens = {
  label: string;
  swatch: string;
  page: string;
  header: string;
  bar: string;
  passage: string;
  editor: string;
  border: string;
  divider: string;
  muted: string;
  chip: string;
  chipActive: string;
  select: string;
  placeholder: string;
  caret: string;
  hlActive: string;
  hlCorrect: string;
  hlWrong: string;
};

const THEMES: Record<ThemeKey, ThemeTokens> = {
  blue: {
    label: "Exam Blue",
    swatch: "bg-[#102f78] text-white border-[#102f78]",
    page: "bg-[#edf3ff] text-slate-900",
    header: "bg-[#102f78] text-white border-blue-900/10",
    bar: "bg-[#e3ecff] border-blue-200 text-slate-700",
    passage: "bg-[#f5f8ff] text-slate-800",
    editor: "bg-white text-slate-900",
    border: "border-blue-100",
    divider: "bg-blue-300",
    muted: "text-slate-500",
    chip: "border-blue-200 bg-white text-slate-600 hover:bg-blue-50",
    chipActive: "border-blue-600 bg-blue-600 text-white",
    select: "border-blue-200 bg-white text-slate-800",
    placeholder: "placeholder:text-slate-300",
    caret: "#2563eb",
    hlActive:
      "rounded bg-yellow-200 px-1 font-bold text-slate-900 border-b-2 border-yellow-500",
    hlCorrect: "rounded bg-green-100 text-green-800",
    hlWrong: "rounded bg-red-100 text-red-800 line-through",
  },
  light: {
    label: "Light",
    swatch: "bg-white text-slate-800 border-slate-300",
    page: "bg-slate-100 text-slate-900",
    header: "bg-[#102f78] text-white border-blue-900/10",
    bar: "bg-slate-50 border-slate-200 text-slate-700",
    passage: "bg-white text-slate-800",
    editor: "bg-white text-slate-900",
    border: "border-slate-200",
    divider: "bg-slate-300",
    muted: "text-slate-500",
    chip: "border-slate-200 bg-white text-slate-600 hover:bg-slate-100",
    chipActive: "border-indigo-600 bg-indigo-600 text-white",
    select: "border-slate-200 bg-white text-slate-800",
    placeholder: "placeholder:text-slate-300",
    caret: "#4f46e5",
    hlActive:
      "rounded bg-yellow-200 px-1 font-bold text-slate-900 border-b-2 border-yellow-500",
    hlCorrect: "rounded bg-green-100 text-green-800",
    hlWrong: "rounded bg-red-100 text-red-800 line-through",
  },
  sepia: {
    label: "Sepia",
    swatch: "bg-[#fbf7ee] text-[#3b2f1e] border-[#dfd2b9]",
    page: "bg-[#efe6d5] text-[#3b2f1e]",
    header: "bg-[#4a3a22] text-[#fbf7ee] border-[#dfd2b9]",
    bar: "bg-[#f3ead8] border-[#dfd2b9] text-[#68563d]",
    passage: "bg-[#fbf7ee] text-[#3b2f1e]",
    editor: "bg-[#fbf7ee] text-[#3b2f1e]",
    border: "border-[#dfd2b9]",
    divider: "bg-[#cdbd9d]",
    muted: "text-[#968265]",
    chip: "border-[#dfd2b9] bg-[#fbf7ee] text-[#68563d] hover:bg-[#f3ead8]",
    chipActive: "border-[#d97706] bg-[#d97706] text-white",
    select: "border-[#dfd2b9] bg-[#fbf7ee] text-[#3b2f1e]",
    placeholder: "placeholder:text-[#c9b99b]",
    caret: "#d97706",
    hlActive:
      "rounded bg-amber-200 px-1 font-bold text-amber-950 border-b-2 border-amber-600",
    hlCorrect: "rounded bg-[#d9ead3] text-[#274e13]",
    hlWrong: "rounded bg-[#f4cccc] text-[#7f1d1d] line-through",
  },
  dark: {
    label: "Dark",
    swatch: "bg-slate-900 text-slate-100 border-slate-700",
    page: "bg-[#081326] text-slate-100",
    header: "bg-[#081a33] text-white border-slate-700",
    bar: "bg-[#0b1f3a] border-slate-700 text-slate-300",
    passage: "bg-[#0b192d] text-slate-200",
    editor: "bg-[#0b192d] text-slate-100",
    border: "border-slate-700",
    divider: "bg-slate-600",
    muted: "text-slate-400",
    chip: "border-slate-700 bg-[#10213a] text-slate-300 hover:bg-[#16304f]",
    chipActive: "border-sky-500 bg-sky-600 text-white",
    select: "border-slate-700 bg-[#10213a] text-slate-100",
    placeholder: "placeholder:text-slate-500",
    caret: "#38bdf8",
    hlActive:
      "rounded bg-indigo-900 px-1 font-bold text-indigo-100 border-b-2 border-indigo-400",
    hlCorrect: "rounded bg-emerald-900/50 text-emerald-300",
    hlWrong: "rounded bg-red-900/50 text-red-300 line-through",
  },
};

const THEME_ORDER: ThemeKey[] = ["blue", "light", "sepia", "dark"];

// ---------------------------------------------------------------------------
// Small presentational helpers for the control ribbon
// ---------------------------------------------------------------------------
function ToolGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="hidden text-[10px] font-extrabold uppercase tracking-wider opacity-60 xl:inline">
        {label}
      </span>
      {children}
    </div>
  );
}

function ToolDivider() {
  return <span className="hidden h-5 w-px bg-current opacity-20 lg:block" />;
}

function ToolButton({
  t,
  active = false,
  onClick,
  icon,
  children,
  title,
}: {
  t: ThemeTokens;
  active?: boolean;
  onClick: () => void;
  icon?: ReactNode;
  children?: ReactNode;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition ${
        active ? t.chipActive : t.chip
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

export function TypingWorkspacePage() {
  const { examId = "", passageId = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const routeState = (location.state ?? {}) as NavigationState;
  const storageKey = `typing-attempt:${examId}:${passageId}`;

  const attemptId =
    routeState.attemptId || sessionStorage.getItem(storageKey) || "";

  const isDemo = routeState.isDemo === true;
  const isAuthenticated = Boolean(getAccessToken()) && !isDemo;

  const [typedText, setTypedText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Workspace preferences (defaults: vertical split, exam blue theme)
  const [layout, setLayout] = useState<LayoutMode>("vertical");
  const [ratio, setRatio] = useState<SplitRatio>("50:50");
  const [swapped, setSwapped] = useState(false);
  const [themeKey, setThemeKey] = useState<ThemeKey>("blue");
  const [fontKey, setFontKey] = useState<FontKey>("sans");
  const [fontSize, setFontSize] = useState(19);
  const [lineHeight, setLineHeight] = useState("1.8");
  const [showPassage, setShowPassage] = useState(true);
  const [liveHighlight, setLiveHighlight] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [strictMode, setStrictMode] = useState(false);
  const [keySound, setKeySound] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState(false);

  // The exam clock starts on the first keystroke, not when the page opens.
  const [started, setStarted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [backspaces, setBackspaces] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [autoSubmitting, setAutoSubmitting] = useState(false);

  const timelineRef = useRef<TimelineEntry[]>([]);
  const inputEventsRef = useRef<TypingInputEvent[]>([]);
  const nextMarkMsRef = useRef(MINUTE_MS);
  const submissionIdRef = useRef<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typedTextRef = useRef("");
  const autoSubmitTriggeredRef = useRef(false);
  const startPerfRef = useRef<number | null>(null);
  const lastWordCountRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const getElapsedMs = useCallback(
    (): number =>
      startPerfRef.current === null
        ? 0
        : performance.now() - startPerfRef.current,
    [],
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const playKeySound = useCallback((isError: boolean) => {
    try {
      if (!audioCtxRef.current) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctx) return;
        audioCtxRef.current = new Ctx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isError ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(isError ? 160 : 540, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(
        isError ? 85 : 130,
        ctx.currentTime + 0.03,
      );
      gain.gain.setValueAtTime(isError ? 0.08 : 0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.03);
    } catch {
      // Audio is a convenience only.
    }
  }, []);

  // Load the workspace fonts once.
  useEffect(() => {
    if (document.getElementById("typing-workspace-fonts")) return;
    const link = document.createElement("link");
    link.id = "typing-workspace-fonts";
    link.rel = "stylesheet";
    link.href = FONTS_URL;
    document.head.appendChild(link);
  }, []);

  const {
    data: exams,
    loading: examsLoading,
    error: examsError,
  } = useAsyncData(() => typingExamApi.getTypingExams(), []);

  const {
    data: passages,
    loading: passagesLoading,
    error: passagesError,
  } = useAsyncData(() => typingExamApi.getExamPassages(examId), [examId]);

  // Candidate profile: requested only for logged-in users.
  const { data: profile } = useAsyncData<PersonalProfile | null>(
    () =>
      isAuthenticated
        ? profileApi.getPersonal()
        : Promise.resolve<PersonalProfile | null>(null),
    [isAuthenticated],
  );

  const displayName = isAuthenticated
    ? profile?.name?.trim() ||
      routeState.userName?.trim() ||
      routeState.user?.name?.trim() ||
      null
    : null;

  const exam = exams?.find((item) => item._id === examId);
  const passage = passages?.find((item) => item._id === passageId);

  // Everything below comes from the backend: no hardcoded duration or labels.
  const durationSeconds =
    routeState.durationSeconds ?? exam?.durationSeconds ?? 0;
  const keystrokesPerWord = exam?.keystrokeRules?.keystrokesPerWord ?? 5;
  const keyboardLayouts =
    exam?.textMetadata?.keyboardLayouts?.map(cleanLabel).join(" / ") ?? "";

  const isIndic = /hindi|marathi|devanagari|^(hi|mr)$/i.test(
    `${passage?.language ?? ""} ${exam?.textMetadata?.script ?? ""}`,
  );
  const fontOptions = isIndic ? INDIC_FONTS : LATIN_FONTS;
  const activeFont =
    fontOptions.find((option) => option.key === fontKey) ?? fontOptions[0];

  const remainingSeconds = started
    ? Math.max(0, Math.ceil(durationSeconds - elapsedSeconds))
    : durationSeconds;

  const t = THEMES[themeKey];

  // Word lists used for live highlighting and telemetry.
  const passageTokens = useMemo(
    () => (passage?.text ?? "").normalize("NFC").split(/(\s+)/),
    [passage?.text],
  );
  const referenceWords = useMemo(
    () => passageTokens.filter((token) => token !== "" && !/^\s+$/.test(token)),
    [passageTokens],
  );
  const typedWords = useMemo(() => {
    const trimmed = typedText.normalize("NFC").trim();
    return trimmed === "" ? [] : trimmed.split(/\s+/);
  }, [typedText]);

  const endsWithSpace = /\s$/.test(typedText);
  const activeWordIndex = endsWithSpace
    ? typedWords.length
    : Math.max(0, typedWords.length - 1);

  // Saves a snapshot for every completed minute (60s, 120s, ...): the text
  // typed at that exact moment. Text only changes inside the input handler, so
  // the text before the first later edit (or the current text on a timer tick)
  // is exactly what was on screen at the mark.
  const flushMinuteMarks = useCallback(
    (uptoMs: number, text: string) => {
      const limitMs = durationSeconds * 1000;
      while (
        nextMarkMsRef.current <= uptoMs &&
        nextMarkMsRef.current <= limitMs
      ) {
        timelineRef.current.push({
          elapsedMs: nextMarkMsRef.current,
          typedText: text,
        });
        nextMarkMsRef.current += MINUTE_MS;
      }
    },
    [durationSeconds],
  );

  const handleTypingChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const el = event.target;
    const next = el.value.slice(0, 30000);
    const prev = typedTextRef.current;
    if (next === prev) return;

    // First keystroke starts the exam clock.
    if (startPerfRef.current === null && next.length > 0) {
      startPerfRef.current = performance.now();
      setStarted(true);
    }
    const elapsedMs = Math.min(
      Math.round(getElapsedMs()),
      durationSeconds * 1000,
    );

    // Minute marks that passed before this edit use the text before it.
    flushMinuteMarks(elapsedMs, prev);

    // Record the edit for server-side replay verification.
    if (inputEventsRef.current.length < MAX_INPUT_EVENTS) {
      const selectionStart = el.selectionStart ?? next.length;
      const selectionEnd = el.selectionEnd ?? selectionStart;
      const edit = diffEdit(prev, next, selectionStart);
      const nativeEvent = event.nativeEvent as InputEvent;
      inputEventsRef.current.push({
        sequence: inputEventsRef.current.length + 1,
        elapsedMs,
        inputType:
          nativeEvent.inputType ||
          (edit.inserted ? "insertText" : "deleteContentBackward"),
        start: edit.start,
        end: edit.end,
        insertedText: edit.inserted,
        deletedText: edit.deleted,
        selectionStartAfter: selectionStart,
        selectionEndAfter: selectionEnd,
        inputSource: "keyboard",
      });
    }

    typedTextRef.current = next;
    setTypedText(next);

    const words = next.normalize("NFC").trim();
    const wordList = words === "" ? [] : words.split(/\s+/);
    if (keySound && next.length > 0) {
      if (/\s$/.test(next) && wordList.length > lastWordCountRef.current) {
        const idx = wordList.length - 1;
        playKeySound(referenceWords[idx] !== wordList[idx]);
      } else {
        playKeySound(false);
      }
    }
    lastWordCountRef.current = wordList.length;
  };

  // Drives the countdown and the minute marks, only after the first key.
  useEffect(() => {
    if (!started) return;

    const timerId = window.setInterval(() => {
      const elapsedMs = Math.min(getElapsedMs(), durationSeconds * 1000);
      setElapsedSeconds(elapsedMs / 1000);
      flushMinuteMarks(elapsedMs, typedTextRef.current);
    }, 500);

    return () => window.clearInterval(timerId);
  }, [started, durationSeconds, getElapsedMs, flushMinuteMarks]);

  useEffect(() => {
    const syncFullscreen = () =>
      setIsBrowserFullscreen(Boolean(document.fullscreenElement));

    document.addEventListener("fullscreenchange", syncFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  // Auto-scroll the reference passage to the word being typed.
  useEffect(() => {
    if (!autoScroll || !liveHighlight || !showPassage) return;
    document
      .getElementById("active-word")
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeWordIndex, autoScroll, liveHighlight, showPassage]);

  const toggleBrowserFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Browser fullscreen can be blocked by browser or device policy.
    }
  };

  const toggleStrictMode = () => {
    if (!strictMode) {
      setStrictMode(true);
      setLiveHighlight(false);
      setThemeKey("blue");
      showToast("Strict mode on: live highlights are hidden.");
    } else {
      setStrictMode(false);
      setLiveHighlight(true);
      showToast("Practice guide restored.");
    }
  };

  const toggleHighlight = () => {
    setLiveHighlight((value) => !value);
    if (!liveHighlight) setStrictMode(false);
  };

  const resetOptions = () => {
    setLayout("vertical");
    setRatio("50:50");
    setSwapped(false);
    setThemeKey("blue");
    setFontKey("sans");
    setFontSize(19);
    setLineHeight("1.8");
    setShowPassage(true);
    setLiveHighlight(true);
    setAutoScroll(true);
    setStrictMode(false);
    setKeySound(false);
    setFocusMode(false);
    showToast("Workspace options reset.");
  };

  const progress = useMemo(() => {
    if (!passage?.text.length) return 0;
    return Math.min(
      100,
      Math.round((typedText.length / passage.text.length) * 100),
    );
  }, [passage, typedText]);

  const totalPassageWords = passage?.wordCount ?? referenceWords.length;
  const remainingWords = Math.max(0, totalPassageWords - typedWords.length);

  const telemetry = useMemo(() => {
    if (typedText.length === 0) {
      return { net: 0, gross: 0, accuracy: 100 };
    }
    let correct = 0;
    typedWords.forEach((word, i) => {
      if (referenceWords[i] === word) correct++;
    });
    // Floor the clock at 5s so the first seconds don't show huge spikes.
    const minutes = Math.max(elapsedSeconds, 5) / 60;
    return {
      net: Math.round(correct / minutes),
      gross: Math.round(
        Array.from(typedText).length / keystrokesPerWord / minutes,
      ),
      accuracy:
        typedWords.length > 0
          ? Math.round((correct / typedWords.length) * 100)
          : 100,
    };
  }, [
    typedText,
    typedWords,
    referenceWords,
    elapsedSeconds,
    keystrokesPerWord,
  ]);

  const remainingTime = useMemo(() => {
    const minutes = Math.floor(remainingSeconds / 60);
    const seconds = remainingSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }, [remainingSeconds]);

  // Reference passage with live word-by-word guidance.
  const passageNodes = useMemo(() => {
    let wordIndex = -1;
    return passageTokens.map((token, i) => {
      if (token === "") return null;
      if (/^\s+$/.test(token)) return token;
      wordIndex++;
      if (!liveHighlight) return <span key={i}>{token}</span>;
      if (wordIndex < activeWordIndex) {
        const ok = typedWords[wordIndex] === token;
        return (
          <span key={i} className={ok ? t.hlCorrect : t.hlWrong}>
            {token}
          </span>
        );
      }
      if (wordIndex === activeWordIndex) {
        return (
          <span key={i} id="active-word" className={t.hlActive}>
            {token}
          </span>
        );
      }
      return <span key={i}>{token}</span>;
    });
  }, [passageTokens, typedWords, activeWordIndex, liveHighlight, t]);

  const submit = async () => {
    if (!attemptId || submitting || typedTextRef.current.length === 0) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      // Same id on every retry, so a repeated request is recognised as the
      // same submission.
      if (!submissionIdRef.current) {
        submissionIdRef.current =
          globalThis.crypto?.randomUUID?.() ??
          `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }

      // Close the timeline: every minute mark reached so far, plus the moment
      // of submission when it falls between two marks.
      const finalText = typedTextRef.current;
      const submittedAtMs = Math.min(
        Math.round(getElapsedMs()),
        durationSeconds * 1000,
      );
      flushMinuteMarks(submittedAtMs, finalText);
      const performanceTimeline = [...timelineRef.current];
      const lastMarkMs = performanceTimeline.at(-1)?.elapsedMs ?? 0;
      if (INCLUDE_FINAL_PARTIAL_SNAPSHOT && submittedAtMs > lastMarkMs) {
        performanceTimeline.push({
          elapsedMs: submittedAtMs,
          typedText: finalText,
        });
      }

      const response: SubmitAttemptResponse = await typingExamApi.submitAttempt(
        attemptId,
        {
          submissionId: submissionIdRef.current,
          typedText: finalText,
          performanceTimeline,
          inputEvents: [...inputEventsRef.current],
        },
      );

      if (!response.result) {
        throw new Error("The server did not return the exam result.");
      }

      sessionStorage.removeItem(storageKey);

      navigate(ROUTES.typingExamResult(examId, attemptId), {
        replace: true,
        state: {
          result: response.result,
          examName: exam?.name ?? "Typing Examination",
          passageTitle: passage?.title ?? "Typing Passage",
          expectedText: passage?.text ?? "",
          typedText,
          idempotent: response.idempotent ?? false,
          isDemo,
          userName: isDemo
            ? routeState.guestName?.trim() || "Guest"
            : (displayName ?? "Signed-in user"),
        },
      });
    } catch (requestError) {
      setSubmitError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
      setAutoSubmitting(false);
    }
  };

  // Submit button / Ctrl+Enter: ask first, showing how many words are left.
  const requestSubmit = () => {
    if (submitting || typedTextRef.current.length === 0) return;
    setConfirmOpen(true);
  };

  const cancelSubmit = () => {
    setConfirmOpen(false);
    textareaRef.current?.focus();
  };

  const confirmSubmit = () => {
    setConfirmOpen(false);
    void submit();
  };

  // Automatically submit a non-empty attempt when the exam timer expires.
  useEffect(() => {
    if (
      started &&
      remainingSeconds === 0 &&
      !submitting &&
      !autoSubmitTriggeredRef.current &&
      typedTextRef.current.length > 0
    ) {
      autoSubmitTriggeredRef.current = true;
      setConfirmOpen(false);
      setAutoSubmitting(true);
      void submit();
    }
    // submit is intentionally read from the current render; the ref prevents repeat submissions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, remainingSeconds, submitting]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.key === "Enter") {
        event.preventDefault();
        if (confirmOpen) confirmSubmit();
        else requestSubmit();
      }
      if (event.key === "Escape" && confirmOpen) cancelSubmit();
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  });

  if (examsLoading || passagesLoading) {
    return (
      <div className="fixed inset-0 z-40 grid place-items-center bg-[#edf3ff] px-4">
        <LoadingState label="Preparing your typing workspace..." />
      </div>
    );
  }

  if (examsError || passagesError) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-[#edf3ff] p-6">
        <div className="mx-auto max-w-3xl">
          <ErrorState
            message={examsError || passagesError || "Unable to load workspace."}
          />
        </div>
      </div>
    );
  }

  if (!passage || !exam) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-[#edf3ff] p-6">
        <div className="mx-auto max-w-3xl">
          <ErrorState message="This exam passage could not be found." />
          <Link
            className="mt-4 inline-flex text-sm font-bold text-blue-700"
            to={ROUTES.typingExam(examId)}
          >
            Back to exam
          </Link>
        </div>
      </div>
    );
  }

  if (!attemptId) {
    return (
      <div className="fixed inset-0 z-40 overflow-y-auto bg-[#edf3ff] p-6">
        <div className="mx-auto max-w-3xl">
          <ErrorState message="This typing attempt is missing. Start the passage again to create a new attempt." />
          <Link
            className="mt-4 inline-flex text-sm font-bold text-blue-700"
            to={ROUTES.typingExam(examId)}
          >
            Back to exam
          </Link>
        </div>
      </div>
    );
  }

  const timerTone = !started
    ? "bg-white/10 text-white"
    : remainingSeconds <= 30
      ? "bg-red-500/80 text-white animate-pulse"
      : remainingSeconds <= 120
        ? "bg-amber-500/80 text-white"
        : "bg-white/10 text-white";

  const arenaDirection =
    layout === "horizontal"
      ? swapped
        ? "flex-col-reverse"
        : "flex-col"
      : swapped
        ? "flex-col-reverse lg:flex-row-reverse"
        : "flex-col lg:flex-row";

  const dividerClass =
    layout === "horizontal" ? "h-px w-full" : "h-px w-full lg:h-full lg:w-px";

  const passageFlex = ratio === "60:40" ? 1.35 : 1;
  const textStyle = {
    fontSize: `${fontSize}px`,
    lineHeight,
    fontFamily: activeFont.stack,
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex h-[100dvh] w-screen min-h-0 flex-col overflow-hidden ${t.page}`}
    >
      {/* ------------------------------------------------------------------ */}
      {/* Row 1: exam identity, timer, live telemetry, primary actions       */}
      {/* ------------------------------------------------------------------ */}
      <header
        className={`z-30 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-2.5 sm:px-6 ${t.header}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15">
            <Keyboard size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-sm font-extrabold tracking-tight sm:text-base">
                {exam.name}
              </h1>
              <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">
                {formatLanguage(passage.language)}
              </span>
              {keyboardLayouts && (
                <span className="hidden rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[11px] font-bold sm:inline">
                  {keyboardLayouts}
                </span>
              )}
              <span className="hidden rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100 sm:inline">
                {formatDuration(durationSeconds)}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs font-medium opacity-75">
              {[exam.post, passage.title].filter(Boolean).join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {displayName && !focusMode && (
            <div
              className="hidden max-w-48 items-center gap-2 text-xs font-semibold xl:flex"
              title={profile?.email ?? undefined}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/15 text-[11px] font-black uppercase">
                {displayName.charAt(0)}
              </span>
              <span className="truncate">{displayName}</span>
            </div>
          )}

          <div
            className={`flex items-center gap-2 rounded-xl px-3.5 py-1.5 font-mono text-base font-black tabular-nums transition-colors ${timerTone}`}
            aria-live="off"
            title={
              started
                ? "Time remaining"
                : "The timer starts when you press your first key"
            }
          >
            <Clock3 size={16} />
            {remainingTime}
            {!started && (
              <span className="hidden font-sans text-[10px] font-semibold opacity-70 lg:inline">
                starts on first key
              </span>
            )}
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <div className="min-w-[78px] rounded-xl bg-white/10 px-3 py-1 text-center">
              <span className="block text-[9px] font-extrabold uppercase tracking-wider text-blue-200">
                Net / Gross
              </span>
              <span className="font-mono text-sm font-extrabold">
                {telemetry.net}
                <span className="opacity-50">/</span>
                <span className="opacity-75">{telemetry.gross}</span>
              </span>
            </div>
            <div className="min-w-[70px] rounded-xl bg-white/10 px-3 py-1 text-center">
              <span className="block text-[9px] font-extrabold uppercase tracking-wider text-emerald-200">
                Accuracy
              </span>
              <span className="font-mono text-sm font-extrabold">
                {telemetry.accuracy}%
              </span>
            </div>
            <div className="min-w-[82px] rounded-xl bg-white/10 px-3 py-1 text-center">
              <span className="block text-[9px] font-extrabold uppercase tracking-wider text-blue-200">
                Words
              </span>
              <span className="font-mono text-sm font-extrabold">
                {typedWords.length} / {totalPassageWords}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void toggleBrowserFullscreen()}
            className="hidden h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-bold transition hover:bg-white/20 sm:inline-flex"
            title={
              isBrowserFullscreen ? "Exit full screen" : "Enter full screen"
            }
            aria-label={
              isBrowserFullscreen ? "Exit full screen" : "Enter full screen"
            }
          >
            {isBrowserFullscreen ? (
              <Minimize2 size={15} />
            ) : (
              <Maximize2 size={15} />
            )}
            <span className="hidden lg:inline">
              {isBrowserFullscreen ? "Exit fullscreen" : "Fullscreen"}
            </span>
          </button>

          <button
            type="button"
            onClick={requestSubmit}
            disabled={submitting || typedText.length === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-white shadow-md shadow-emerald-900/20 transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCircle2 size={16} />
            {submitting ? "Submitting..." : "Submit test"}
            <Send size={14} className="hidden sm:block" />
          </button>
        </div>
      </header>

      {/* ------------------------------------------------------------------ */}
      {/* Row 2: workspace controls ribbon                                   */}
      {/* ------------------------------------------------------------------ */}
      {!focusMode && (
        <div
          className={`z-20 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-4 py-2 text-xs sm:px-6 ${t.bar}`}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <ToolGroup label="Layout">
              <ToolButton
                t={t}
                active={layout === "vertical"}
                onClick={() => setLayout("vertical")}
                icon={<Columns2 size={14} />}
                title="Passage and typing side by side"
              >
                Vertical
              </ToolButton>
              <ToolButton
                t={t}
                active={layout === "horizontal"}
                onClick={() => setLayout("horizontal")}
                icon={<Rows2 size={14} />}
                title="Passage on top, typing below"
              >
                Horizontal
              </ToolButton>
              <ToolButton
                t={t}
                onClick={() =>
                  setRatio((r) => (r === "50:50" ? "60:40" : "50:50"))
                }
                title="Switch pane ratio"
              >
                <span className="font-mono">{ratio}</span>
              </ToolButton>
              <ToolButton
                t={t}
                active={swapped}
                onClick={() => setSwapped((v) => !v)}
                icon={<ArrowLeftRight size={14} />}
                title="Swap passage and typing panes"
              />
            </ToolGroup>

            <ToolDivider />

            <ToolGroup label="Theme">
              {THEME_ORDER.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setThemeKey(key)}
                  title={THEMES[key].label}
                  aria-pressed={themeKey === key}
                  className={`h-8 rounded-lg border px-2.5 text-xs font-bold transition ${THEMES[key].swatch} ${
                    themeKey === key
                      ? "ring-2 ring-blue-500 ring-offset-1 ring-offset-transparent"
                      : "opacity-80 hover:opacity-100"
                  }`}
                >
                  {THEMES[key].label}
                </button>
              ))}
            </ToolGroup>

            <ToolDivider />

            <ToolGroup label="Text">
              <select
                value={activeFont.key}
                onChange={(e) => setFontKey(e.target.value as FontKey)}
                title="Font family"
                className={`h-8 rounded-lg border px-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 ${t.select}`}
              >
                {fontOptions.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <div
                className={`inline-flex h-8 items-center overflow-hidden rounded-lg border ${t.chip}`}
              >
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(14, s - 2))}
                  className="px-2.5 font-extrabold hover:bg-black/5"
                  title="Decrease font size"
                >
                  A-
                </button>
                <span className="px-1.5 font-mono text-[11px] font-bold">
                  {fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(32, s + 2))}
                  className="px-2.5 font-extrabold hover:bg-black/5"
                  title="Increase font size"
                >
                  A+
                </button>
              </div>
              <select
                value={lineHeight}
                onChange={(e) => setLineHeight(e.target.value)}
                title="Line spacing"
                className={`h-8 rounded-lg border px-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500 ${t.select}`}
              >
                <option value="1.5">1.5x</option>
                <option value="1.8">1.8x</option>
                <option value="2.1">2.1x</option>
              </select>
            </ToolGroup>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ToolButton
              t={t}
              active={showPassage}
              onClick={() => setShowPassage((v) => !v)}
              icon={showPassage ? <Eye size={13} /> : <EyeOff size={13} />}
              title="Show or hide the original passage"
            >
              Passage
            </ToolButton>
            <ToolButton
              t={t}
              active={liveHighlight}
              onClick={toggleHighlight}
              icon={<Highlighter size={13} />}
              title="Highlight the current word and mark mistakes live"
            >
              Highlight guide
            </ToolButton>
            <ToolButton
              t={t}
              active={autoScroll}
              onClick={() => setAutoScroll((v) => !v)}
              icon={<ArrowDownToLine size={13} />}
              title="Scroll the passage as you type"
            >
              Auto-scroll
            </ToolButton>
            <ToolButton
              t={t}
              active={strictMode}
              onClick={toggleStrictMode}
              icon={<ShieldAlert size={13} />}
              title="Exam hall mode: hides live highlights"
            >
              Strict mode
            </ToolButton>
            <ToolButton
              t={t}
              active={keySound}
              onClick={() => setKeySound((v) => !v)}
              icon={keySound ? <Volume2 size={13} /> : <VolumeX size={13} />}
              title="Keystroke sound"
            >
              Key sound
            </ToolButton>
            <ToolButton
              t={t}
              onClick={() => setFocusMode(true)}
              icon={<Minimize2 size={13} />}
              title="Hide this toolbar"
            >
              Focus
            </ToolButton>
            <span className="mx-0.5 hidden h-5 w-px bg-current opacity-20 lg:block" />
            <button
              type="button"
              onClick={resetOptions}
              title="Restore default workspace options"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
            >
              <RotateCcw size={13} />
              Reset options
            </button>
          </div>
        </div>
      )}

      {focusMode && (
        <button
          type="button"
          onClick={() => setFocusMode(false)}
          className="absolute right-4 top-[72px] z-30 inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-white/90 px-2.5 text-xs font-bold text-blue-700 shadow transition hover:bg-white"
        >
          <Maximize2 size={13} />
          Show toolbar
        </button>
      )}

      {/* ------------------------------------------------------------------ */}
      {/* Workspace: vertical by default, one thin line between the panes    */}
      {/* ------------------------------------------------------------------ */}
      <main className={`flex min-h-0 flex-1 overflow-hidden ${arenaDirection}`}>
        {showPassage && (
          <>
            <section
              style={{ flex: `${passageFlex} 1 0%` }}
              className={`flex min-h-0 min-w-0 flex-col overflow-hidden ${t.passage}`}
            >
              <div
                className={`flex h-11 shrink-0 items-center justify-between gap-2 border-b px-5 ${t.border}`}
              >
                <h2 className="flex min-w-0 items-center gap-2 text-sm font-bold">
                  <FileText size={16} className="shrink-0 text-blue-500" />
                  <span className="truncate">Original passage</span>
                </h2>
                <div
                  className={`flex shrink-0 items-center gap-3 text-[11px] font-semibold ${t.muted}`}
                >
                  <span>
                    {passage.wordCount ?? countWords(passage.text)} words
                  </span>
                  {passage.keystrokeCount != null && (
                    <span>{passage.keystrokeCount} keystrokes</span>
                  )}
                  <span className="font-mono">{progress}% done</span>
                </div>
              </div>
              <div
                dir="auto"
                className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap px-6 py-5"
                style={textStyle}
              >
                {passageNodes}
              </div>
            </section>

            <div
              className={`shrink-0 ${t.divider} ${dividerClass}`}
              aria-hidden="true"
            />
          </>
        )}

        <section
          style={{ flex: "1 1 0%" }}
          className={`flex min-h-0 min-w-0 flex-col overflow-hidden ${t.editor}`}
        >
          <div
            className={`flex h-11 shrink-0 items-center justify-between gap-3 border-b px-5 ${t.border}`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  started ? "animate-pulse bg-emerald-500" : "bg-amber-500"
                }`}
              />
              <h2 className="text-sm font-bold">Your typing</h2>
              <span className={`hidden truncate text-xs lg:inline ${t.muted}`}>
                {started
                  ? "Live: type steadily and accurately"
                  : "Ready: the timer starts on your first key"}
              </span>
            </div>
            <div
              className={`flex shrink-0 items-center gap-3 text-[11px] font-medium sm:text-xs ${t.muted}`}
            >
              <span>{countWords(typedText)} words</span>
              <span>{typedText.length} chars</span>
              <span>{backspaces} backspaces</span>
            </div>
          </div>

          <label htmlFor="typing-answer" className="sr-only">
            Your typing
          </label>
          <textarea
            id="typing-answer"
            ref={textareaRef}
            value={typedText}
            onChange={handleTypingChange}
            onKeyDown={(event) => {
              if (event.key === "Backspace") setBackspaces((n) => n + 1);
            }}
            onPaste={(event) => {
              event.preventDefault();
              showToast("Paste is disabled per exam rules.");
            }}
            onCopy={(event) => event.preventDefault()}
            onCut={(event) => event.preventDefault()}
            onDrop={(event) => event.preventDefault()}
            onContextMenu={(event) => event.preventDefault()}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            autoFocus
            disabled={submitting || (started && remainingSeconds === 0)}
            placeholder="Start typing here..."
            dir="auto"
            className={`min-h-0 w-full flex-1 resize-none border-0 bg-transparent px-6 py-5 outline-none focus:ring-0 disabled:opacity-60 ${t.placeholder}`}
            style={{ ...textStyle, caretColor: t.caret }}
          />

          {submitError && (
            <div
              role="alert"
              className="mx-5 mb-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {submitError}
            </div>
          )}
        </section>
      </main>

      {/* ------------------------------------------------------------------ */}
      {/* Footer: progress and exam rules                                    */}
      {/* ------------------------------------------------------------------ */}
      <footer
        className={`flex min-h-11 shrink-0 items-center gap-4 border-t px-4 py-2 text-[11px] font-semibold sm:px-6 ${t.bar}`}
      >
        <span className="hidden shrink-0 sm:inline">
          Progress <span className="text-blue-600">{progress}%</span>
        </span>
        <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-black/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-700 to-cyan-400 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="hidden shrink-0 md:inline">
          Copy, paste and right-click are disabled
        </span>
        <span className="hidden shrink-0 lg:inline">
          Ctrl + Enter to submit
        </span>
        <span className="shrink-0">Auto-submits at 00:00</span>
      </footer>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-[120] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="submit-dialog-title"
        >
          <div
            className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${t.editor} ${t.border}`}
          >
            <h2 id="submit-dialog-title" className="text-lg font-extrabold">
              Submit your test?
            </h2>
            <p className={`mt-1 text-sm ${t.muted}`}>
              {remainingWords > 0
                ? "You have not typed the whole passage yet."
                : "You have typed the whole passage."}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-3 text-center">
              <div className={`rounded-xl border p-3 ${t.border}`}>
                <span className={`block text-[11px] font-bold ${t.muted}`}>
                  Words typed
                </span>
                <span className="font-mono text-xl font-extrabold">
                  {typedWords.length}
                </span>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  remainingWords > 0
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : `${t.border}`
                }`}
              >
                <span className="block text-[11px] font-bold opacity-70">
                  Words remaining
                </span>
                <span className="font-mono text-xl font-extrabold">
                  {remainingWords}
                </span>
              </div>
              <div className={`rounded-xl border p-3 ${t.border}`}>
                <span className={`block text-[11px] font-bold ${t.muted}`}>
                  Time left
                </span>
                <span className="font-mono text-xl font-extrabold">
                  {remainingTime}
                </span>
              </div>
            </div>

            <p className={`mt-3 text-xs ${t.muted}`}>
              Once you submit, you cannot change your answer.
            </p>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={cancelSubmit}
                className={`h-10 rounded-xl border px-4 text-sm font-bold transition ${t.chip}`}
              >
                Continue typing
              </button>
              <button
                type="button"
                onClick={confirmSubmit}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-sm font-extrabold text-white transition hover:bg-emerald-600"
              >
                <CheckCircle2 size={16} />
                Submit now
              </button>
            </div>
          </div>
        </div>
      )}

      {autoSubmitting && (
        <div className="fixed inset-0 z-[130] grid place-items-center bg-slate-950/70 backdrop-blur-sm">
          <div className="rounded-2xl bg-white px-8 py-6 text-center text-slate-900 shadow-2xl">
            <p className="text-base font-extrabold">Time is up</p>
            <p className="mt-1 text-sm text-slate-500">
              Submitting your test...
            </p>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-16 right-5 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
