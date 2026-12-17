import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  XCircle,
} from "lucide-react";

import { getApiErrorMessage } from "../../../shared/api/axios";
import { typingExamApi } from "../services/typingExamApi";
import type {
  DetailErrorType,
  MetricKind,
  MistakeType,
  SubmitResult,
  TypingResultDetailRecord,
  TypingResultSummary,
} from "../types/typingExam.types";
import {
  CardHead,
  Panel,
  ReportStyle,
  Row,
  type ReportPage,
  SmallUnitToggle,
  clock,
  fmt,
  int,
  pickMetric,
} from "../components/resultShared";
import { TypingResultAnalyticsPage } from "./TypingResultAnalyticsPage";

// ---------------------------------------------------------------------------
// types & small helpers
// ---------------------------------------------------------------------------
type NavigationState = {
  result?: SubmitResult;
  examName?: string;
  passageTitle?: string;
  expectedText?: string;
  typedText?: string;
  metric?: MetricKind;
};

type DetailRecord = TypingResultDetailRecord;
type DetailCollection = Record<DetailErrorType, DetailRecord[]>;
const EMPTY_DETAILS: DetailCollection = {
  incorrect: [],
  missing: [],
  extra: [],
};
const ROW_STEP = 200;

// One normalised word-level mistake (from the mistakes engine, or from detail records).
type WordMistake = {
  id: number;
  type: string;
  operation: string;
  index: number | null; // 1-based word number in the passage
  typedIndex: number | null; // 1-based word number in the typed text
  expected: string;
  typed: string;
  weight: number;
  severity: string;
};

const ALL_MISTAKE_TYPES: MistakeType[] = [
  "SPELLING",
  "DIACRITIC",
  "OMISSION",
  "ADDITION",
  "REPETITION",
  "INCOMPLETE_WORD",
  "NUMBER",
  "SYMBOL",
  "SPACING",
  "CAPITALISATION",
  "PUNCTUATION",
  "TRANSPOSITION",
];

function tone(type: string) {
  if (type === "OMISSION" || type === "INCOMPLETE_WORD")
    return {
      pill: "bg-amber-50 text-amber-800 border-amber-200",
      exp: "bg-amber-100 text-amber-900 border-amber-300",
      typ: "bg-amber-50 text-amber-800 border-dashed border-amber-400",
    };
  if (type === "REPETITION" || type === "ADDITION")
    return {
      pill: "bg-purple-50 text-purple-700 border-purple-200",
      exp: "bg-purple-100 text-purple-900 border-purple-300",
      typ: "bg-purple-100 text-purple-900 border-purple-300",
    };
  if (["PUNCTUATION", "CAPITALISATION", "SPACING"].includes(type))
    return {
      pill: "bg-sky-50 text-sky-700 border-sky-200",
      exp: "bg-sky-100 text-sky-900 border-sky-300",
      typ: "bg-sky-50 text-sky-800 border-sky-300",
    };
  return {
    pill: "bg-rose-50 text-rose-700 border-rose-200",
    exp: "bg-emerald-100 text-emerald-900 border-emerald-300",
    typ: "bg-rose-50 text-rose-700 border-rose-300",
  };
}

function firstText(...values: unknown[]): string {
  for (const v of values) if (typeof v === "string" && v.trim()) return v;
  return "";
}
function asRecord(v: unknown): Record<string, unknown> | undefined {
  return v && typeof v === "object"
    ? (v as Record<string, unknown>)
    : undefined;
}
function extractAttemptTexts(raw: unknown) {
  const top = asRecord(raw);
  const data = asRecord(top?.data);
  const roots = [
    top,
    data,
    asRecord(top?.attempt),
    asRecord(data?.attempt),
    asRecord(top?.result),
    asRecord(data?.result),
  ].filter((r): r is Record<string, unknown> => !!r);
  return {
    expected: firstText(
      ...roots.flatMap((r) => [
        r.originalText,
        r.expectedText,
        r.passageText,
        r.referenceText,
        asRecord(r.passage)?.text,
        asRecord(r.passage)?.content,
      ]),
    ),
    typed: firstText(
      ...roots.flatMap((r) => [
        r.typedText,
        r.submittedText,
        r.userText,
        r.typed,
        r.answer,
      ]),
    ),
  };
}

const textKey = (id: string) => `typing-result-text:${id}`;
function readStoredText(
  id: string,
): { expectedText: string; typedText: string } | null {
  if (!id || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(textKey(id));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeStoredText(
  id: string,
  v: { expectedText: string; typedText: string },
) {
  if (!id || typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(textKey(id), JSON.stringify(v));
  } catch {
    /* storage unavailable */
  }
}

async function loadAllDetails(attemptId: string, type: DetailErrorType) {
  const all: DetailRecord[] = [];
  let page = 1;
  let more = true;
  while (more) {
    const res = await typingExamApi.getResultDetails(attemptId, {
      page,
      limit: 100,
      type,
    });
    all.push(...(res.records as DetailRecord[]));
    more = res.pagination.hasNextPage;
    page += 1;
    if (page > res.pagination.totalPages + 1) break;
  }
  return all;
}

// "␣" space, "↵" new line, "∅" empty, "—" not present.
function glyph(v: string | null): string {
  if (v == null) return "—";
  if (v === "") return "∅";
  if (!v.trim())
    return v.replace(/ /g, "␣").replace(/\n/g, "↵").replace(/\t/g, "⇥");
  return v;
}

// ---------------------------------------------------------------------------
// passage panels
// ---------------------------------------------------------------------------
type Select = (id: number, from: "row" | "token") => void;

function dim(filter: string, m: WordMistake) {
  return filter !== "ALL" && filter !== m.type ? "opacity-30" : "";
}

function PassagePanel({
  text,
  side,
  mistakes,
  filter,
  selectedId,
  onSelect,
}: {
  text: string;
  side: "expected" | "typed";
  mistakes: WordMistake[];
  filter: string;
  selectedId: number | null;
  onSelect: Select;
}) {
  const map = new Map<number, WordMistake>();
  mistakes.forEach((m) => {
    const k = side === "expected" ? m.index : m.typedIndex;
    if (k != null) map.set(k, m);
  });
  let w = 0;
  const nodes = text.split(/(\s+)/u).map((part, i) => {
    if (/^\s+$/u.test(part)) return <span key={i}>{part}</span>;
    w += 1;
    const m = map.get(w);
    if (!m) return <span key={i}>{part}</span>;
    const t = tone(m.type);
    return (
      <button
        key={i}
        type="button"
        id={`${side}-tok-${m.id}`}
        onClick={() => onSelect(m.id, "token")}
        title={`#${m.id} ${m.type}: expected "${m.expected}", typed "${m.typed}"`}
        className={`mx-0.5 inline-flex cursor-pointer items-center rounded border px-1.5 py-0.5 font-semibold ${
          side === "expected" ? t.exp : t.typ
        } ${dim(filter, m)} ${selectedId === m.id ? "outline outline-2 outline-offset-2 outline-indigo-600" : ""}`}
      >
        {part}
      </button>
    );
  });

  // Words after the last typed word were never typed: show them as one missing block.
  const tail =
    side === "typed"
      ? mistakes.filter(
          (m) => m.operation === "OMISSION" && m.index != null && m.index > w,
        )
      : [];

  return (
    <div className="max-h-[380px] overflow-y-auto whitespace-pre-wrap break-words p-4 [overflow-wrap:anywhere] text-sm leading-8 text-slate-800">
      {nodes}
      {tail.length > 0 && (
        <button
          type="button"
          id={`typed-tok-${tail[0].id}`}
          onClick={() => onSelect(tail[0].id, "token")}
          title={`${tail.length} words were not typed`}
          className={`ml-1 inline-flex cursor-pointer items-center rounded border border-dashed border-amber-400 bg-amber-50 px-1.5 py-0.5 font-mono text-xs font-bold text-amber-800 ${dim(filter, tail[0])} ${
            tail.some((m) => m.id === selectedId)
              ? "outline outline-2 outline-offset-2 outline-indigo-600"
              : ""
          }`}
        >
          [missing {tail.length} {tail.length === 1 ? "word" : "words"}:{" "}
          {tail[0].expected} … {tail[tail.length - 1].expected}]
        </button>
      )}
    </div>
  );
}

function InlineDiff({
  expectedText,
  mistakes,
  filter,
  selectedId,
  onSelect,
}: {
  expectedText: string;
  mistakes: WordMistake[];
  filter: string;
  selectedId: number | null;
  onSelect: Select;
}) {
  const words = expectedText.split(/\s+/u).filter(Boolean);
  const byExpected = new Map<number, WordMistake>();
  const additions = new Map<number, WordMistake>();
  mistakes.forEach((m) => {
    if (m.operation === "ADDITION" || m.index == null) {
      if (m.typedIndex != null) additions.set(m.typedIndex, m);
    } else byExpected.set(m.index, m);
  });

  const out: ReactNode[] = [];
  let typedSoFar = 0;
  const chip = (m: WordMistake, body: ReactNode, cls: string) => (
    <button
      key={`m-${m.id}`}
      type="button"
      id={`inline-tok-${m.id}`}
      onClick={() => onSelect(m.id, "token")}
      title={`#${m.id} ${m.type}`}
      className={`mx-0.5 inline-flex cursor-pointer items-center gap-1 rounded-md border px-1.5 py-0.5 align-baseline ${cls} ${dim(filter, m)} ${
        selectedId === m.id
          ? "outline outline-2 outline-offset-2 outline-indigo-600"
          : ""
      }`}
    >
      {body}
    </button>
  );
  const flushAdditions = () => {
    let a = additions.get(typedSoFar + 1);
    while (a) {
      out.push(
        chip(
          a,
          <>+{a.typed}</>,
          "border-purple-300 bg-purple-100 font-mono text-xs font-bold text-purple-900",
        ),
      );
      typedSoFar += 1;
      a = additions.get(typedSoFar + 1);
    }
  };

  let run: WordMistake[] = [];
  const flushRun = () => {
    if (!run.length) return;
    const first = run[0];
    const shown = run
      .slice(0, 40)
      .map((x) => x.expected)
      .join(" ");
    out.push(
      chip(
        first,
        <>
          [missing{run.length > 1 ? ` ${run.length} words` : ""}: {shown}
          {run.length > 40 ? ` … +${run.length - 40} more` : ""}]
        </>,
        "border-dashed border-amber-400 bg-amber-100 font-mono text-xs font-bold text-amber-900",
      ),
    );
    run = [];
  };

  words.forEach((word, i) => {
    const m = byExpected.get(i + 1);
    if (!(m && m.operation === "OMISSION")) flushRun();
    flushAdditions();
    if (!m) {
      out.push(<span key={`w-${i}`}> {word} </span>);
      typedSoFar += 1;
    } else if (m.operation === "OMISSION") {
      run.push(m);
    } else {
      const sky = tone(m.type).typ.includes("sky");
      out.push(
        chip(
          m,
          <>
            <del className="font-mono text-xs text-rose-600">
              {m.typed || "∅"}
            </del>
            <span className="text-[10px] text-slate-400">→</span>
            <strong className={sky ? "text-sky-800" : "text-emerald-700"}>
              {m.expected}
            </strong>
          </>,
          sky ? "border-sky-300 bg-sky-50" : "border-rose-200 bg-rose-50",
        ),
      );
      typedSoFar += 1;
    }
  });
  flushRun();
  flushAdditions();

  return (
    <div className="max-h-[420px] select-text overflow-y-auto [overflow-wrap:anywhere] rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-sm leading-8 text-slate-800 sm:p-5 sm:text-[15px]">
      {out}
    </div>
  );
}

// ---------------------------------------------------------------------------
// page
// ---------------------------------------------------------------------------
export function TypingResultPage() {
  const { examId = "", attemptId = "" } = useParams();
  const location = useLocation();
  const nav = (location.state ?? {}) as NavigationState;

  const [summary, setSummary] = useState<TypingResultSummary | null>(null);
  const [details, setDetails] = useState<DetailCollection>(EMPTY_DETAILS);
  const [attemptRaw, setAttemptRaw] = useState<unknown>(null);
  const [passageFallback, setPassageFallback] = useState("");
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stored] = useState(() => readStoredText(attemptId));

  const [choice, setChoice] = useState<MetricKind | null>(nav.metric ?? null);
  const [compareView, setCompareView] = useState<"side" | "inline">("side");
  const [filter, setFilter] = useState<string>("ALL");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [page, setPage] = useState<ReportPage>("result");
  const [auditOpen, setAuditOpen] = useState(false);
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [charFilter, setCharFilter] = useState<DetailErrorType | "all">("all");
  const [rowLimit, setRowLimit] = useState(ROW_STEP);

  useEffect(() => {
    if (nav.expectedText?.trim() && nav.typedText?.trim())
      writeStoredText(attemptId, {
        expectedText: nav.expectedText,
        typedText: nav.typedText,
      });
  }, [attemptId, nav.expectedText, nav.typedText]);

  useEffect(() => {
    if (!attemptId) {
      setError("Attempt ID is missing.");
      setLoading(false);
      setDetailsLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setDetailsLoading(true);
    Promise.allSettled([
      typingExamApi.getResultSummary(attemptId),
      typingExamApi.getAttempt(attemptId),
      loadAllDetails(attemptId, "incorrect"),
      loadAllDetails(attemptId, "missing"),
      loadAllDetails(attemptId, "extra"),
    ])
      .then(([s, a, inc, mis, ext]) => {
        if (!active) return;
        if (s.status === "fulfilled") setSummary(s.value.result);
        else {
          const message = getApiErrorMessage(s.reason);
          setError(message);
        }
        if (a.status === "fulfilled") setAttemptRaw(a.value);
        setDetails({
          incorrect: inc.status === "fulfilled" ? inc.value : [],
          missing: mis.status === "fulfilled" ? mis.value : [],
          extra: ext.status === "fulfilled" ? ext.value : [],
        });
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setDetailsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [attemptId]);

  // ---- derived data -------------------------------------------------------
  const wordCore =
    summary?.coreMetrics.word ?? summary?.coreMetrics.hybrid?.word ?? null;
  const charCore =
    summary?.coreMetrics.character ??
    summary?.coreMetrics.hybrid?.character ??
    null;
  const hasWord = !!wordCore;
  const hasChar = !!charCore;
  const examType = String(summary?.examType ?? summary?.exam.type ?? "WORD");
  const metric = pickMetric(choice, examType, hasWord, hasChar);
  const isChar = metric === "character";
  const unit = isChar ? "CPM" : "WPM";
  const km = summary?.coreMetrics.keystrokes ?? null;
  const mm = summary?.coreMetrics.mistakes ?? null;
  const qualification = summary?.qualification ?? nav.result?.qualification;
  const passed = qualification?.passed ?? null;
  const speedPolicy = summary?.examPolicy.speed ?? nav.result?.speed ?? null;
  const marks = summary?.examPolicy.marks ?? nav.result?.marks ?? null;
  const verification = summary?.verification ?? nav.result?.verification;
  const inputEvents = nav.result?.inputEvents ?? null;
  const counts = isChar ? summary?.summary.characters : summary?.summary.words;
  const netSpeed = isChar ? charCore?.correctCpm : wordCore?.correctWpm;
  const grossSpeed = isChar ? charCore?.grossCpm : wordCore?.grossWpm;
  const required =
    speedPolicy?.required != null &&
    String(speedPolicy.unit).toUpperCase() === unit
      ? speedPolicy.required
      : null;
  const duration = summary?.examPolicy.test?.durationSeconds;

  const api = extractAttemptTexts(attemptRaw);
  const expectedText = firstText(
    nav.expectedText,
    stored?.expectedText,
    api.expected,
    passageFallback,
  );
  const typedText = firstText(nav.typedText, stored?.typedText, api.typed);
  const lookupTitle = summary?.passage.title ?? nav.passageTitle;

  // The API now returns only the metrics of the exam type. For a WORD exam
  // there is no character block, so the Character Summary is built from the
  // texts and the keystroke block instead of staying empty.
  const charFallback = (() => {
    if (charCore) return null;
    const expectedChars = expectedText ? Array.from(expectedText).length : null;
    const typedChars = typedText ? Array.from(typedText).length : null;
    const aligned = km?.alignedKeystrokes ?? null;
    const errors = km?.errorKeystrokes ?? null;
    const accuracy = km?.keystrokeAccuracy ?? null;
    const elapsed = km?.elapsedSeconds ?? summary?.elapsedSeconds ?? 0;
    const grossCpm =
      typedChars != null && elapsed > 0 ? typedChars / (elapsed / 60) : null;
    if (
      expectedChars == null &&
      typedChars == null &&
      aligned == null &&
      accuracy == null
    )
      return null;
    return { expectedChars, typedChars, aligned, errors, accuracy, grossCpm };
  })();

  useEffect(() => {
    if (expectedText || loading || !examId || !lookupTitle) return;
    let active = true;
    typingExamApi
      .getExamPassages(examId)
      .then((list) => {
        if (!active) return;
        const hit = list.find((p) => p.title === lookupTitle);
        if (hit?.text) setPassageFallback(hit.text);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [expectedText, loading, examId, lookupTitle]);

  const byUnit = (list: DetailRecord[], u: "WORD" | "CHARACTER") =>
    list.filter((r) => (r.unit ?? "WORD") === u);

  // Word mistakes: prefer the mistakes engine, fall back to detail records.
  const wordMistakes: WordMistake[] = (() => {
    let base: Omit<WordMistake, "id">[];
    if (mm?.records?.length) {
      base = mm.records.map((r) => ({
        type: String(r.type),
        operation: String(r.operation),
        index: r.index,
        typedIndex: r.typedIndex,
        expected: r.expected,
        typed: r.typed,
        weight: r.weight,
        severity: String(r.severity),
      }));
    } else {
      base = [
        ...byUnit(details.incorrect, "WORD").map((r) => ({
          type: "SPELLING",
          operation: "SUBSTITUTION",
          index: r.index as number | null,
          typedIndex: r.index as number | null,
          expected: r.expected ?? "",
          typed: r.typed ?? "",
          weight: 1,
          severity: "FULL",
        })),
        ...byUnit(details.extra, "WORD").map((r) => ({
          type: "ADDITION",
          operation: "ADDITION",
          index: null as number | null,
          typedIndex: r.index as number | null,
          expected: "",
          typed: r.typed ?? "",
          weight: 1,
          severity: "FULL",
        })),
      ];
    }

    // The mistakes engine can stop at the last typed word, so every word the
    // candidate never reached is added here as a missing word.
    const covered = new Set(
      base
        .filter((m) => m.operation === "OMISSION" && m.index != null)
        .map((m) => m.index as number),
    );
    const addMissing = (index: number, expected: string) => {
      if (covered.has(index)) return;
      covered.add(index);
      base.push({
        type: "OMISSION",
        operation: "OMISSION",
        index,
        typedIndex: null,
        expected,
        typed: "",
        weight: 1,
        severity: "FULL",
      });
    };
    byUnit(details.missing, "WORD").forEach((r) =>
      addMissing(r.index, r.expected ?? ""),
    );
    if (expectedText && !detailsLoading) {
      const words = expectedText.split(/\s+/u).filter(Boolean);
      const reached = mm?.reachedWords ?? wordCore?.typedWords ?? words.length;
      for (let i = reached + 1; i <= words.length; i += 1)
        addMissing(i, words[i - 1]);
    }

    return base
      .sort(
        (a, b) =>
          (a.index ?? a.typedIndex ?? 0) - (b.index ?? b.typedIndex ?? 0),
      )
      .map((m, i) => ({ ...m, id: i + 1 }));
  })();

  const typeCounts = wordMistakes.reduce<Record<string, number>>((acc, m) => {
    acc[m.type] = (acc[m.type] ?? 0) + 1;
    return acc;
  }, {});
  const filterCards = [
    { key: "ALL", label: "All Mistakes", count: wordMistakes.length },
    ...Object.entries(typeCounts).map(([key, count]) => ({
      key,
      label: key,
      count,
    })),
  ];
  const visibleMistakes =
    filter === "ALL"
      ? wordMistakes
      : wordMistakes.filter((m) => m.type === filter);
  const omissions = wordMistakes.filter((m) => m.operation === "OMISSION");
  const omissionGroups = (() => {
    const sorted = omissions
      .filter((m) => m.index != null)
      .sort((a, b) => (a.index as number) - (b.index as number));
    const groups: WordMistake[][] = [];
    sorted.forEach((m) => {
      const g = groups[groups.length - 1];
      if (g && (g[g.length - 1].index as number) + 1 === m.index) g.push(m);
      else groups.push([m]);
    });
    return groups;
  })();
  const wordMissingRecords = byUnit(details.missing, "WORD");

  const charRecords = {
    incorrect: byUnit(details.incorrect, "CHARACTER"),
    missing: byUnit(details.missing, "CHARACTER"),
    extra: byUnit(details.extra, "CHARACTER"),
  };
  const charVisible = (
    charFilter === "all"
      ? [...charRecords.incorrect, ...charRecords.missing, ...charRecords.extra]
      : charRecords[charFilter]
  ).sort((a, b) => a.index - b.index);

  const select: Select = (id, from) => {
    setSelectedId(id);
    window.requestAnimationFrame(() => {
      const target =
        from === "row"
          ? compareView === "inline"
            ? `inline-tok-${id}`
            : document.getElementById(`typed-tok-${id}`)
              ? `typed-tok-${id}`
              : `expected-tok-${id}`
          : `mrow-${id}`;
      document.getElementById(target)?.scrollIntoView({
        behavior: "smooth",
        block: from === "row" ? "center" : "nearest",
      });
    });
  };

  const switchMetric = (m: MetricKind) => {
    setChoice(m);
    setRowLimit(ROW_STEP);
    setCharFilter("all");
  };

  // ---- guards -------------------------------------------------------------
  if (loading)
    return (
      <main className="grid min-h-[60vh] place-items-center bg-[#F8FAFC] text-sm font-semibold text-slate-500">
        Loading your result…
      </main>
    );
  if (!summary)
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <Panel className="p-8">
          <AlertTriangle className="text-amber-500" size={34} />
          <h1 className="mt-4 text-2xl font-black text-slate-900">
            Result unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {error ?? "We could not load this attempt."}
          </p>
          <Link
            to={`/typing-exams/${encodeURIComponent(examId)}`}
            className="mt-6 inline-flex rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white"
          >
            Back to exam
          </Link>
        </Panel>
      </main>
    );

  const examName = nav.examName ?? summary.exam.name;
  const passageTitle = nav.passageTitle ?? summary.passage.title;
  const marksPct =
    marks?.obtained != null && marks.maximum
      ? (marks.obtained / marks.maximum) * 100
      : null;
  const speedPct =
    required && netSpeed != null
      ? Math.min(100, (netSpeed / required) * 100)
      : null;
  const charErrTotal =
    (charCore?.incorrectCharacters ?? 0) +
    (charCore?.missingCharacters ?? 0) +
    (charCore?.extraCharacters ?? 0);

  return (
    <main className="typing-report min-h-screen bg-[#F8FAFC] px-4 py-6 text-slate-900 antialiased sm:px-6 lg:px-8">
      <ReportStyle />
      <div className="mx-auto max-w-[1400px] space-y-6">
        {/* slim control row (replaces the old sticky header) */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={`/typing-exams/${encodeURIComponent(examId)}`}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-indigo-700"
          >
            <ArrowLeft size={14} /> Back to exam
          </Link>
          {page === "result" && (
            <button
              type="button"
              onClick={() => setPage("analytics")}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <BarChart3 size={14} /> View Analytics
            </button>
          )}
        </div>

        {page === "analytics" ? (
          <TypingResultAnalyticsPage
            embedded
            metric={metric}
            onMetricChange={switchMetric}
            onBack={() => {
              setPage("result");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ) : (
          <>
            {/* verdict */}
            <Panel className="p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-center">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      Official Result Summary
                    </span>
                    <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {summary.exam.code}
                    </span>
                    <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                      examType: {examType} •{" "}
                      {metric === "word" ? "WORD view" : "CHARACTER view"}
                    </span>
                    {inputEvents && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          inputEvents.status === "VERIFIED"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {inputEvents.status === "VERIFIED" && (
                          <CheckCircle2 size={13} />
                        )}
                        Input Events: {inputEvents.status} ({inputEvents.count})
                      </span>
                    )}
                    <span className="ml-auto">
                      <SmallUnitToggle
                        metric={metric}
                        hasWord={hasWord}
                        hasChar={hasChar}
                        onChange={switchMetric}
                      />
                    </span>
                  </div>
                  <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl lg:text-3xl">
                    {examName}
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 sm:text-sm">
                    <span>
                      <span className="text-slate-400">Passage:</span>{" "}
                      <strong className="text-slate-800">{passageTitle}</strong>
                    </span>
                    <span className="text-slate-300">|</span>
                    <span>
                      <span className="text-slate-400">Policy:</span>{" "}
                      <strong className="text-slate-800">
                        {summary.examPolicy.assessmentType ?? "—"}
                      </strong>
                    </span>
                    <span className="text-slate-300">|</span>
                    <span>
                      <span className="text-slate-400">Duration:</span>{" "}
                      <strong className="text-slate-800">
                        {clock(duration ?? summary.elapsedSeconds)}
                      </strong>
                    </span>
                    {km?.keyboardLayout && (
                      <>
                        <span className="text-slate-300">|</span>
                        <span>
                          <span className="text-slate-400">Layout:</span>{" "}
                          <strong className="font-mono text-slate-800">
                            {km.keyboardLayout}
                          </strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div
                  className={`flex shrink-0 flex-col items-start justify-between gap-2 rounded-2xl border p-4 sm:flex-row sm:items-center xl:flex-col xl:items-end ${
                    passed === true
                      ? "border-emerald-200 bg-emerald-50/80"
                      : passed === false
                        ? "border-rose-200 bg-rose-50/80"
                        : "border-amber-200 bg-amber-50/80"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm ${
                        passed === true
                          ? "bg-emerald-600"
                          : passed === false
                            ? "bg-rose-600"
                            : "bg-amber-500"
                      }`}
                    >
                      {passed === true ? (
                        <CheckCircle2 size={20} />
                      ) : passed === false ? (
                        <XCircle size={20} />
                      ) : (
                        <AlertTriangle size={20} />
                      )}
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Qualification status
                      </div>
                      <div
                        className={`text-xl font-extrabold tracking-tight ${
                          passed === true
                            ? "text-emerald-700"
                            : passed === false
                              ? "text-rose-700"
                              : "text-amber-700"
                        }`}
                      >
                        {qualification?.status ?? "NOT_CALCULATED"}
                      </div>
                    </div>
                  </div>
                  {qualification?.reasons?.[0] && (
                    <span className="max-w-[260px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                      {qualification.reasons[0]}
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 lg:flex-row lg:items-center">
                {verification && !verification.officialCalculationAvailable ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                    <AlertTriangle
                      size={16}
                      className="shrink-0 text-amber-600"
                    />
                    <span>
                      The official marks calculation formula has not been
                      independently verified (
                      <span className="font-mono font-semibold">
                        officialCalculationAvailable: false
                      </span>
                      ).
                    </span>
                  </div>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setAuditOpen((v) => !v)}
                  className="shrink-0 self-start rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200/70 lg:self-auto"
                >
                  {auditOpen
                    ? "Hide Audit IDs & Timestamps ▴"
                    : "Show Audit IDs & Timestamps ▾"}
                </button>
              </div>

              {auditOpen && (
                <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    [
                      "Attempt ID / Exam ID",
                      `Att: ${summary.attemptId}`,
                      `Exm: ${summary.exam.id}`,
                    ],
                    [
                      "Result ID",
                      `Res: ${summary.resultId}`,
                      `Passage: ${summary.passage.id}`,
                    ],
                    [
                      "Word & Character Result IDs",
                      `Wrd: ${nav.result?.details?.wordResultId ?? "—"}`,
                      `Chr: ${nav.result?.details?.characterResultId ?? "—"}`,
                    ],
                    [
                      "Session timestamps",
                      `Start: ${summary.attempt.startedAt}`,
                      `Submt: ${summary.submittedAt}`,
                    ],
                  ].map(([title, a, b]) => (
                    <div
                      key={title}
                      className="rounded-xl border border-slate-200/70 bg-slate-50 p-2.5"
                    >
                      <div className="text-[10px] font-semibold text-slate-400">
                        {title}
                      </div>
                      <div
                        className="mt-0.5 truncate font-mono text-[11px] text-slate-800"
                        title={a}
                      >
                        {a}
                      </div>
                      <div
                        className="truncate font-mono text-[11px] text-slate-500"
                        title={b}
                      >
                        {b}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            {/* hero KPIs */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {/* 1. marks (word) / character accuracy (character) */}
              {isChar ? (
                <Panel className="flex flex-col justify-between border-emerald-200">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Character accuracy
                      </span>
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold">
                        {int(charCore?.correctCharacters)}
                      </span>
                      <span className="text-base font-semibold text-slate-400">
                        / {int(charCore?.expectedCharacters)}
                      </span>
                      <span className="ml-auto rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                        {fmt(charCore?.accuracy, 2)}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="h-2.5 w-full rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{
                          width: `${Math.min(100, charCore?.accuracy ?? 0)}%`,
                        }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                      <span>
                        Aligned:{" "}
                        <strong>{int(km?.alignedKeystrokes)} ks</strong>
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {fmt(charCore?.accuracy, 2)}% exact
                      </span>
                    </div>
                  </div>
                </Panel>
              ) : (
                <Panel
                  className={`flex flex-col justify-between ${marks?.passed === false ? "border-rose-200" : "border-emerald-200"}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Marks policy
                      </span>
                      {marks?.passed != null && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${marks.passed ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}
                        >
                          {marks.passed ? "PASSED" : "FAILED"}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold">
                        {marks?.obtained != null
                          ? fmt(marks.obtained, 2)
                          : "N/A"}
                      </span>
                      {marks?.maximum != null && (
                        <span className="text-base font-semibold text-slate-400">
                          / {marks.maximum}
                        </span>
                      )}
                      {marksPct != null && (
                        <span className="ml-auto rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          {marksPct.toFixed(2)}%
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-4">
                    <div className="relative h-2.5 w-full rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${marksPct ?? 0}%` }}
                      />
                      {marks?.minimumPassingMarks != null && marks.maximum ? (
                        <div
                          className="absolute top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-slate-900"
                          style={{
                            left: `${(marks.minimumPassingMarks / marks.maximum) * 100}%`,
                          }}
                        />
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                      <span>
                        Min pass:{" "}
                        <strong>{marks?.minimumPassingMarks ?? "—"}</strong>
                      </span>
                      {marks?.obtained != null &&
                        marks.minimumPassingMarks != null && (
                          <span
                            className={`font-semibold ${marks.obtained >= marks.minimumPassingMarks ? "text-emerald-700" : "text-rose-600"}`}
                          >
                            {marks.obtained - marks.minimumPassingMarks >= 0
                              ? "+"
                              : ""}
                            {(
                              marks.obtained - marks.minimumPassingMarks
                            ).toFixed(2)}{" "}
                            buffer
                          </span>
                        )}
                    </div>
                  </div>
                </Panel>
              )}

              {/* 2. speed */}
              <Panel
                className={`flex flex-col justify-between ${required != null && netSpeed != null && netSpeed < required ? "border-rose-200" : "border-slate-200"}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Speed policy
                    </span>
                    {speedPolicy?.passed != null && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${speedPolicy.passed ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}
                      >
                        {speedPolicy.passed ? "PASSED" : "FAILED"}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span
                      className={`text-3xl font-extrabold ${speedPolicy?.passed === false ? "text-rose-600" : "text-slate-900"}`}
                    >
                      {fmt(netSpeed)}
                    </span>
                    <span className="text-base font-semibold text-slate-400">
                      {unit}
                    </span>
                    <span className="ml-auto rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">
                      {required != null
                        ? `Req: ${required} ${unit}`
                        : speedPolicy?.required != null
                          ? `Req: ${speedPolicy.required} ${speedPolicy.unit}`
                          : "No target"}
                    </span>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${speedPct != null && speedPct >= 100 ? "bg-emerald-500" : "bg-rose-500"}`}
                      style={{ width: `${speedPct ?? 0}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
                    <span>
                      Gross:{" "}
                      <strong>
                        {fmt(grossSpeed)} {unit}
                      </strong>
                    </span>
                    {required != null && netSpeed != null && (
                      <span
                        className={`font-semibold ${netSpeed >= required ? "text-emerald-700" : "text-rose-600"}`}
                      >
                        {netSpeed >= required
                          ? `+${(netSpeed - required).toFixed(1)}`
                          : `-${(required - netSpeed).toFixed(1)}`}{" "}
                        {unit} {netSpeed >= required ? "above" : "gap"}
                      </span>
                    )}
                  </div>
                </div>
              </Panel>

              {/* 3. key depressions */}
              <Panel className="flex flex-col justify-between border-sky-200">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sky-700">
                      Key depressions (KDPH)
                    </span>
                    <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-700">
                      {fmt(km?.keystrokeAccuracy, 2)}% Acc
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold">
                      {int(km?.alignedKdph)}
                    </span>
                    <span className="text-sm font-semibold text-slate-400">
                      KDPH
                    </span>
                    <span className="ml-auto rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                      {fmt(km?.alignedStandardWpm, 2)} Std WPM
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                  <span>
                    Typed:{" "}
                    <strong className="text-slate-900">
                      {int(km?.typedKeystrokes)}
                    </strong>{" "}
                    / {int(km?.expectedKeystrokes)}
                  </span>
                  <span>
                    Aligned:{" "}
                    <strong className="text-emerald-700">
                      {int(km?.alignedKeystrokes)}
                    </strong>
                  </span>
                  <span>
                    Err:{" "}
                    <strong className="text-rose-600">
                      {int(km?.errorKeystrokes)}
                    </strong>
                  </span>
                </div>
              </Panel>

              {/* 4. mistakes */}
              <Panel className="flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {isChar
                        ? "Character discrepancies"
                        : "Mistakes & accuracy"}
                    </span>
                    {!isChar && mm?.rules.presets?.[0] && (
                      <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700">
                        {mm.rules.presets[0]}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold">
                      {isChar
                        ? charErrTotal
                        : (mm?.fullMistakes ?? wordMistakes.length)}
                    </span>
                    <span className="text-sm font-semibold text-slate-500">
                      {isChar ? "Char errors" : "Full mistakes"}
                    </span>
                    <span className="ml-auto rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                      {isChar
                        ? `${charCore?.incorrectCharacters ?? 0} Inc / ${charCore?.missingCharacters ?? 0} Mis / ${charCore?.extraCharacters ?? 0} Ext`
                        : `${fmt(mm?.errorPercentage, 2)}% Err`}
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-600">
                  <span>
                    Word Acc:{" "}
                    <strong className="text-emerald-700">
                      {fmt(wordCore?.accuracy, 2)}%
                    </strong>
                  </span>
                  <span>
                    Char Acc:{" "}
                    <strong className="text-emerald-700">
                      {fmt(charCore?.accuracy ?? charFallback?.accuracy, 2)}%
                    </strong>
                  </span>
                  <span>
                    Net:{" "}
                    <strong className="text-indigo-700">
                      {fmt(mm?.netWpm ?? wordCore?.correctWpm)} WPM
                    </strong>
                  </span>
                </div>
              </Panel>
            </div>

            {/* detail grid */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Panel className="flex flex-col justify-between">
                <div>
                  <CardHead
                    badge="KD"
                    badgeClass="bg-sky-100 text-sky-700"
                    title="Key Depressions & Keystrokes"
                    sub={
                      km
                        ? `v${km.version} • ${km.unit} • ${km.keystrokesPerWord} ks/word`
                        : "Keystroke data not available"
                    }
                    chip={
                      <span className="rounded border border-sky-200 bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-sky-700">
                        {km?.rulesSource ?? "—"}
                      </span>
                    }
                  />
                  <div className="mt-3 space-y-2 text-xs">
                    <Row label="Expected keystrokes">
                      {int(km?.expectedKeystrokes)}
                    </Row>
                    <Row label="Typed / reached">
                      {int(km?.typedKeystrokes)}{" "}
                      <span className="font-normal text-slate-400">
                        / {int(km?.reachedKeystrokes)}
                      </span>
                    </Row>
                    <Row label="Aligned / error">
                      <span className="text-emerald-700">
                        {int(km?.alignedKeystrokes)}
                      </span>{" "}
                      /{" "}
                      <span className="text-rose-600">
                        {int(km?.errorKeystrokes)}
                      </span>
                    </Row>
                    <Row label="Keystroke accuracy">
                      <span className="text-emerald-700">
                        {fmt(km?.keystrokeAccuracy, 2)}%
                      </span>
                    </Row>
                    <Row label="Gross / aligned KDPH">
                      <span className="text-indigo-700">
                        {int(km?.grossKdph)} / {int(km?.alignedKdph)}
                      </span>
                    </Row>
                    <Row label="Std words (exp / typ)">
                      {fmt(km?.expectedStandardWords)} /{" "}
                      {fmt(km?.typedStandardWords)}
                    </Row>
                    <Row label="Std WPM (gross / aligned)" last>
                      {fmt(km?.grossStandardWpm, 2)} /{" "}
                      <span className="text-indigo-700">
                        {fmt(km?.alignedStandardWpm, 2)}
                      </span>
                    </Row>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 font-mono text-[11px] text-slate-400">
                  <span>shiftCounted: {String(km?.shiftCounted ?? "—")}</span>
                  <span>
                    elapsed: {int(km?.elapsedSeconds ?? summary.elapsedSeconds)}
                    s
                  </span>
                </div>
              </Panel>

              <Panel className="flex flex-col justify-between">
                <div>
                  <CardHead
                    badge="W"
                    badgeClass="bg-indigo-100 text-indigo-700"
                    title="Word Metrics"
                    sub="Word-by-word comparison summary"
                    chip={
                      <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {fmt(wordCore?.accuracy, 2)}% Acc
                      </span>
                    }
                  />
                  {wordCore ? (
                    <div className="mt-3 space-y-2 text-xs">
                      <Row label="Expected words">
                        {int(wordCore.expectedWords)}
                      </Row>
                      <Row label="Typed words">{int(wordCore.typedWords)}</Row>
                      <Row label="Correct words">
                        <span className="text-emerald-700">
                          {int(wordCore.correctWords)}
                        </span>
                      </Row>
                      <Row label="Incorrect words">
                        <span className="text-rose-600">
                          {int(wordCore.incorrectWords)}
                        </span>
                      </Row>
                      <Row label="Missing words">
                        <span className="text-amber-700">
                          {int(wordCore.missingWords)}
                        </span>
                      </Row>
                      <Row label="Extra words">
                        <span className="text-violet-700">
                          {int(wordCore.extraWords)}
                        </span>
                      </Row>
                      <Row label="Gross / correct WPM" last>
                        {fmt(wordCore.grossWpm)} /{" "}
                        <span className="text-indigo-700">
                          {fmt(wordCore.correctWpm)}
                        </span>
                      </Row>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-400">
                      Word metrics were not returned for this attempt.
                    </p>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  <span>Marks formula:</span>
                  <span className="font-mono font-semibold text-slate-800">
                    {marks?.obtained != null
                      ? `${fmt(marks.obtained, 2)} / ${marks.maximum ?? "—"}`
                      : "N/A"}
                  </span>
                </div>
              </Panel>

              <Panel
                className={`flex flex-col justify-between ${isChar ? "border-emerald-300 ring-2 ring-emerald-500/15" : ""}`}
              >
                <div>
                  <CardHead
                    badge="C"
                    badgeClass="bg-emerald-100 text-emerald-700"
                    title={
                      isChar
                        ? "Character Metrics (Primary)"
                        : "Character Summary"
                    }
                    sub={
                      isChar
                        ? "Full character error breakdown & CPM speed"
                        : "High-level character metrics"
                    }
                    chip={
                      <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        {fmt(charCore?.accuracy ?? charFallback?.accuracy, 2)}%
                        Acc
                      </span>
                    }
                  />
                  {charCore ? (
                    <div className="mt-3 space-y-2 text-xs">
                      <Row label="Expected characters">
                        {int(charCore.expectedCharacters)}
                      </Row>
                      <Row label="Typed characters">
                        {int(charCore.typedCharacters)}
                      </Row>
                      <Row label="Correct characters">
                        <span className="text-emerald-700">
                          {int(charCore.correctCharacters)}
                        </span>
                      </Row>
                      {isChar && (
                        <>
                          <Row label="Incorrect characters">
                            <span className="text-rose-600">
                              {int(charCore.incorrectCharacters)}
                            </span>
                          </Row>
                          <Row label="Missing characters">
                            <span className="text-amber-700">
                              {int(charCore.missingCharacters)}
                            </span>
                          </Row>
                          <Row label="Extra characters">
                            <span className="text-violet-700">
                              {int(charCore.extraCharacters)}
                            </span>
                          </Row>
                        </>
                      )}
                      <Row label="Gross / correct CPM" last>
                        {fmt(charCore.grossCpm)} /{" "}
                        <span className="text-emerald-700">
                          {fmt(charCore.correctCpm)}
                        </span>
                      </Row>
                    </div>
                  ) : charFallback ? (
                    <div className="mt-3 space-y-2 text-xs">
                      <Row label="Expected characters">
                        {int(charFallback.expectedChars)}
                      </Row>
                      <Row label="Typed characters">
                        {int(charFallback.typedChars)}
                      </Row>
                      <Row label="Aligned / error keystrokes">
                        <span className="text-emerald-700">
                          {int(charFallback.aligned)}
                        </span>{" "}
                        /{" "}
                        <span className="text-rose-600">
                          {int(charFallback.errors)}
                        </span>
                      </Row>
                      <Row label="Keystroke accuracy">
                        <span className="text-emerald-700">
                          {fmt(charFallback.accuracy, 2)}%
                        </span>
                      </Row>
                      <Row label="Gross CPM" last>
                        {fmt(charFallback.grossCpm)}
                      </Row>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-400">
                      Character metrics were not returned for this attempt.
                    </p>
                  )}
                  {!isChar && hasChar && (
                    <div className="mt-3 rounded-xl border border-slate-200/70 bg-slate-50 p-2.5 text-[11px] text-slate-500">
                      Char-by-char error details hidden in WORD view.{" "}
                      <button
                        type="button"
                        onClick={() => switchMetric("character")}
                        className="font-semibold text-indigo-600 hover:underline"
                      >
                        Switch to CHARACTER
                      </button>
                    </div>
                  )}
                </div>
              </Panel>

              <Panel className="flex flex-col justify-between">
                <div>
                  <CardHead
                    badge="M"
                    badgeClass="bg-rose-100 text-rose-700"
                    title="Mistakes & Rules Engine"
                    sub={
                      mm
                        ? `v${mm.version} • ${mm.rules.speedBasis} / ${mm.rules.errorBase}`
                        : "Mistake engine not available"
                    }
                    chip={
                      <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                        {fmt(mm?.errorPercentage, 2)}% Err
                      </span>
                    }
                  />
                  {mm ? (
                    <div className="mt-3 space-y-2 text-xs">
                      <Row label="Full / half / ignored">
                        <span className="text-rose-600">{mm.fullMistakes}</span>{" "}
                        / {mm.halfMistakes} / {mm.ignoredMistakes}
                      </Row>
                      <Row label="Penalised mistakes">
                        <span className="text-amber-800">
                          {mm.penalisedMistakes}
                        </span>
                      </Row>
                      <Row label="Engine accuracy / net WPM">
                        {fmt(mm.accuracy, 2)}% /{" "}
                        <span className="text-indigo-700">
                          {fmt(mm.netWpm)}
                        </span>
                      </Row>
                      <Row label="Gross WPM">{fmt(mm.grossWpm)}</Row>
                      <Row label="Reached / error base words">
                        {mm.reachedWords} / {mm.errorBaseWords}
                      </Row>
                      <Row label="Records" last>
                        {mm.recordCount}
                        {mm.recordsTruncated ? " (truncated)" : ""}
                      </Row>
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-400">
                      The mistakes engine did not return data for this attempt.
                    </p>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
                  <span className="text-slate-500">
                    Preset:{" "}
                    <strong className="font-mono text-indigo-700">
                      {mm?.rules.presets?.[0] ?? "—"}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMatrixOpen((v) => !v)}
                    className="font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    12-Rule Matrix {matrixOpen ? "▴" : "▾"}
                  </button>
                </div>
              </Panel>
            </div>

            {matrixOpen && (
              <Panel className="p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold">
                        Exam rules & mistake severity matrix (12 categories)
                      </h2>
                      <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-rose-700">
                        halfMistakeEnabled:{" "}
                        {String(mm?.rules.halfMistakeEnabled ?? false)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Severity and weight applied to each category, with how
                      many times it occurred.
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">
                    maxRecords: {mm?.rules.maxRecords ?? "—"} •
                    recordsTruncated: {String(mm?.recordsTruncated ?? false)}
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                  {ALL_MISTAKE_TYPES.map((t) => {
                    const sev = String(mm?.rules.severity?.[t] ?? "FULL");
                    const stat = mm?.byType?.[t];
                    return (
                      <div
                        key={t}
                        className="rounded-xl border border-slate-200/80 bg-slate-50 p-3"
                      >
                        <span
                          className="block truncate font-mono text-[11px] font-bold text-slate-800"
                          title={t}
                        >
                          {t}
                        </span>
                        <div className="mt-2 flex items-center justify-between">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${sev === "FULL" ? "bg-rose-100 text-rose-800" : sev === "HALF" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-600"}`}
                          >
                            {sev} (
                            {stat?.weight ??
                              (sev === "HALF"
                                ? (mm?.rules.halfMistakeWeight ?? 0.5)
                                : sev === "FULL"
                                  ? 1
                                  : 0)}
                            )
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            ×{stat?.count ?? 0}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Panel>
            )}

            {/* ================= WORD: compare passage & correction ================= */}
            {!isChar && (
              <section className="w-full min-w-0 space-y-5 border-t-2 border-slate-200/80 pt-3">
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
                  <div>
                    <span className="mb-1.5 inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      Compare Passage & Correction • WORD Evaluation
                    </span>
                    <h2 className="text-xl font-extrabold tracking-tight">
                      Compare Passage & Correction Analysis
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                      Compare the expected passage against your typed text and
                      inspect all {wordMistakes.length} word-level corrections.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
                      {(["side", "inline"] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setCompareView(v)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${compareView === v ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                        >
                          {v === "side"
                            ? "Side-by-Side Compare"
                            : "Inline Correction Diff"}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFilter("ALL");
                        setSelectedId(null);
                      }}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Reset Filter
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                  {filterCards.map((c) => {
                    const on = filter === c.key;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setFilter(c.key)}
                        className={`rounded-2xl border p-3 text-left transition ${on ? "border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-600/15" : "border-slate-200 bg-white hover:border-slate-300"}`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`truncate font-mono text-[11px] font-bold ${on ? "text-indigo-700" : "text-slate-500"}`}
                          >
                            {c.label}
                          </span>
                        </div>
                        <div className="mt-1 text-xl font-extrabold">
                          {c.count}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {wordMistakes.length
                            ? ((c.count / wordMistakes.length) * 100).toFixed(0)
                            : 0}
                          % of errors
                        </div>
                      </button>
                    );
                  })}
                </div>

                <Panel className="min-w-0 space-y-4 overflow-hidden p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center">
                    <div>
                      <h3 className="text-base font-bold">
                        {compareView === "side"
                          ? "Side-by-Side Passage Comparison (Expected vs. Typed)"
                          : "Inline Passage Correction Diff"}
                      </h3>
                      <p className="text-xs text-slate-500">
                        Click any highlighted word, or a row in the table, to
                        cross-highlight.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-800">
                        Expected word
                      </span>
                      <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-medium text-rose-700">
                        Wrong / spelling
                      </span>
                      <span className="rounded border border-purple-200 bg-purple-100 px-2 py-0.5 font-medium text-purple-800">
                        +Extra / repetition
                      </span>
                      <span className="rounded border border-dashed border-amber-400 bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
                        [Missing]
                      </span>
                      <span className="rounded border border-sky-200 bg-sky-50 px-2 py-0.5 font-medium text-sky-800">
                        Punctuation / caps
                      </span>
                    </div>
                  </div>

                  {detailsLoading ? (
                    <div className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                      Loading all word-level corrections…
                    </div>
                  ) : !expectedText ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                      The original passage text could not be loaded for this
                      attempt. Open the result right after submitting, or make
                      sure the attempt API returns <code>originalText</code> and{" "}
                      <code>typedText</code>.
                    </div>
                  ) : compareView === "side" ? (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div className="flex min-w-0 flex-col rounded-xl border border-emerald-200/80 bg-emerald-50/20">
                        <div className="flex items-center justify-between rounded-t-xl border-b border-emerald-200/70 bg-emerald-50/60 px-4 py-2.5">
                          <span className="text-xs font-bold text-emerald-900">
                            Expected Reference Passage (
                            {wordCore?.expectedWords ?? "—"} words)
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-emerald-700">
                            TARGET TEXT
                          </span>
                        </div>
                        <PassagePanel
                          text={expectedText}
                          side="expected"
                          mistakes={wordMistakes}
                          filter={filter}
                          selectedId={selectedId}
                          onSelect={select}
                        />
                      </div>
                      <div className="flex min-w-0 flex-col rounded-xl border border-indigo-200/80 bg-indigo-50/15">
                        <div className="flex items-center justify-between rounded-t-xl border-b border-indigo-200/70 bg-indigo-50/60 px-4 py-2.5">
                          <span className="text-xs font-bold text-indigo-950">
                            Your Typed Passage ({wordCore?.typedWords ?? "—"}{" "}
                            words)
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-indigo-700">
                            {wordCore?.correctWords ?? 0} CORRECT •{" "}
                            {wordMistakes.length} MISTAKES
                          </span>
                        </div>
                        {typedText ? (
                          <PassagePanel
                            text={typedText}
                            side="typed"
                            mistakes={wordMistakes}
                            filter={filter}
                            selectedId={selectedId}
                            onSelect={select}
                          />
                        ) : (
                          <p className="p-4 text-sm text-amber-800">
                            The typed text is not available for this attempt.
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <InlineDiff
                      expectedText={expectedText}
                      mistakes={wordMistakes}
                      filter={filter}
                      selectedId={selectedId}
                      onSelect={select}
                    />
                  )}
                </Panel>

                <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-8 min-w-0">
                    <div className="flex flex-col justify-between gap-2 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:p-5">
                      <div>
                        <h3 className="text-base font-bold">
                          Word Corrections & Mistake Records (
                          {visibleMistakes.length} of {wordMistakes.length})
                        </h3>
                        <p className="text-xs text-slate-500">
                          Click a row to highlight the exact word in the passage
                          above.
                        </p>
                      </div>
                      <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                        Showing: {filter} ({visibleMistakes.length})
                      </div>
                    </div>
                    <div className="max-h-[440px] overflow-auto">
                      <table className="w-full border-collapse text-left text-xs sm:text-sm">
                        <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                          <tr>
                            {[
                              "#",
                              "Category",
                              "Operation",
                              "Exp / Typ idx",
                              "Expected (correct)",
                              "Typed (submitted)",
                              "Penalty",
                            ].map((h, i) => (
                              <th
                                key={h}
                                className={`px-3.5 py-3 font-semibold ${i === 6 ? "text-right" : ""}`}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {visibleMistakes.slice(0, rowLimit).map((m) => (
                            <tr
                              key={m.id}
                              id={`mrow-${m.id}`}
                              onClick={() => select(m.id, "row")}
                              className={`cursor-pointer transition-colors ${selectedId === m.id ? "bg-indigo-50/90" : "hover:bg-slate-50"}`}
                            >
                              <td className="px-3.5 py-2.5 font-mono font-bold text-slate-500">
                                {m.id}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <span
                                  className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${tone(m.type).pill}`}
                                >
                                  {m.type}
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-[11px] text-slate-600">
                                {m.operation}
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-xs text-slate-700">
                                {m.index ?? "null"} / {m.typedIndex ?? "null"}
                              </td>
                              <td className="px-3.5 py-2.5">
                                {m.expected === "" ? (
                                  <span className="italic text-slate-400">
                                    "" (none)
                                  </span>
                                ) : (
                                  <span className="font-mono font-bold text-emerald-700">
                                    {m.expected}
                                  </span>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5">
                                {m.typed === "" ? (
                                  <span className="italic text-amber-700">
                                    "" (omitted)
                                  </span>
                                ) : (
                                  <span className="font-mono font-bold text-rose-600">
                                    {m.typed}
                                  </span>
                                )}
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-mono text-xs font-bold text-rose-700">
                                -{m.weight} {m.severity}
                              </td>
                            </tr>
                          ))}
                          {!visibleMistakes.length && (
                            <tr>
                              <td
                                colSpan={7}
                                className="p-8 text-center text-sm text-slate-500"
                              >
                                No word-level mistakes in this category.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                      {visibleMistakes.length > rowLimit && (
                        <div className="border-t border-slate-100 p-3 text-center">
                          <button
                            type="button"
                            onClick={() => setRowLimit((n) => n + ROW_STEP)}
                            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                          >
                            Show more ({visibleMistakes.length - rowLimit} left)
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <Panel className="min-w-0 space-y-4 xl:col-span-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="text-base font-bold">
                          Missing Word Record
                        </h3>
                        <p className="text-xs text-slate-500">
                          Word-level omission spans
                        </p>
                      </div>
                      <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-800">
                        UNIT: WORD
                      </span>
                    </div>
                    {omissionGroups.length ? (
                      <div className="max-h-[360px] space-y-3 overflow-y-auto">
                        {omissionGroups.map((g) => {
                          const first = g[0];
                          const last = g[g.length - 1];
                          const start = wordMissingRecords.find(
                            (x) => x.index === first.index,
                          )?.expectedPosition?.start;
                          const end = wordMissingRecords.find(
                            (x) => x.index === last.index,
                          )?.expectedPosition?.end;
                          const chars = g.reduce(
                            (n, x) => n + x.expected.length,
                            0,
                          );
                          return (
                            <div
                              key={first.id}
                              className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4"
                            >
                              <div className="flex items-center justify-between">
                                <span className="rounded bg-amber-200/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-900">
                                  {g.length === 1
                                    ? `Word index #${first.index}`
                                    : `Word index #${first.index}–#${last.index}`}
                                </span>
                                <span className="font-mono text-xs font-semibold text-amber-800">
                                  {g.length} {g.length === 1 ? "word" : "words"}{" "}
                                  • {chars} chars omitted
                                </span>
                              </div>
                              <div>
                                <div className="text-xs text-slate-500">
                                  Expected {g.length === 1 ? "word" : "text"}:
                                </div>
                                {g.length === 1 ? (
                                  <div className="mt-0.5 font-mono text-2xl font-extrabold text-amber-950">
                                    "{first.expected}"
                                  </div>
                                ) : (
                                  <div className="mt-1 max-h-28 overflow-y-auto font-mono text-sm leading-6 text-amber-950">
                                    {g.map((x) => x.expected).join(" ")}
                                  </div>
                                )}
                              </div>
                              <div className="space-y-1 rounded-xl border border-amber-200/80 bg-white p-3 text-xs">
                                <div className="flex justify-between">
                                  <span className="text-slate-500">
                                    Expected position:
                                  </span>
                                  <span className="font-mono font-bold text-indigo-700">
                                    {start != null && end != null
                                      ? `start: ${start} → end: ${end}`
                                      : "not provided"}
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-slate-500">
                                    Typed value:
                                  </span>
                                  <span className="font-mono font-semibold text-rose-600">
                                    null (omitted)
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">
                        No omitted words in this attempt.
                      </p>
                    )}
                  </Panel>
                </div>
              </section>
            )}

            {/* ================= CHARACTER inspector ================= */}
            {isChar && (
              <section className="space-y-6 border-t-2 border-slate-200/80 pt-3">
                <div>
                  <span className="mb-1.5 inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                    CHARACTER Mode • Character-by-Character Evaluation
                  </span>
                  <h2 className="text-xl font-extrabold tracking-tight">
                    Character Error & Missing Records Inspector
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                    {charCore?.incorrectCharacters ?? 0} incorrect,{" "}
                    {charCore?.missingCharacters ?? 0} missing and{" "}
                    {charCore?.extraCharacters ?? 0} extra characters, with
                    exact code-point indices.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {[
                    {
                      k: "incorrect" as const,
                      label: "Incorrect characters",
                      n: charCore?.incorrectCharacters ?? 0,
                      sub: "Substituted code-points",
                      sym: "≠",
                      c: "rose",
                    },
                    {
                      k: "missing" as const,
                      label: "Missing characters",
                      n: charCore?.missingCharacters ?? 0,
                      sub: "Omitted characters & spaces",
                      sym: "−",
                      c: "amber",
                    },
                    {
                      k: "extra" as const,
                      label: "Extra characters",
                      n: charCore?.extraCharacters ?? 0,
                      sub: "Unwanted inserted code-points",
                      sym: "+",
                      c: "violet",
                    },
                  ].map((t) => (
                    <button
                      key={t.k}
                      type="button"
                      onClick={() => {
                        setCharFilter(charFilter === t.k ? "all" : t.k);
                        setRowLimit(ROW_STEP);
                      }}
                      className={`flex items-center justify-between rounded-2xl border bg-white p-5 text-left shadow-sm transition ${
                        t.c === "rose"
                          ? "border-rose-200"
                          : t.c === "amber"
                            ? "border-amber-200"
                            : "border-violet-200"
                      } ${charFilter === t.k ? "ring-2 ring-indigo-500/30" : ""}`}
                    >
                      <div>
                        <div
                          className={`text-xs font-bold uppercase tracking-wider ${t.c === "rose" ? "text-rose-600" : t.c === "amber" ? "text-amber-700" : "text-violet-700"}`}
                        >
                          {t.label}
                        </div>
                        <div
                          className={`mt-1 text-3xl font-extrabold ${t.c === "rose" ? "text-rose-700" : t.c === "amber" ? "text-amber-700" : "text-violet-700"}`}
                        >
                          {t.n}{" "}
                          <span className="text-sm font-semibold text-slate-400">
                            chars
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          {t.sub}
                        </div>
                      </div>
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl font-mono text-lg font-bold ${t.c === "rose" ? "bg-rose-50 text-rose-600" : t.c === "amber" ? "bg-amber-50 text-amber-700" : "bg-violet-50 text-violet-700"}`}
                      >
                        {t.sym}
                      </div>
                    </button>
                  ))}
                </div>

                <Panel className="space-y-5 p-5 sm:p-6">
                  <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
                    <div>
                      <h3 className="text-base font-bold sm:text-lg">
                        {charFilter === "all"
                          ? "All character records"
                          : `${charFilter[0].toUpperCase()}${charFilter.slice(1)} character records`}{" "}
                        ({charVisible.length})
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Exact character index positions from the detail result.{" "}
                        <code className="rounded bg-amber-100 px-1 py-0.5 font-bold text-amber-800">
                          ␣
                        </code>{" "}
                        marks a space.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(["all", "incorrect", "missing", "extra"] as const).map(
                        (t) => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setCharFilter(t);
                              setRowLimit(ROW_STEP);
                            }}
                            className={`rounded-lg px-3 py-1.5 text-xs font-bold capitalize ${charFilter === t ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
                          >
                            {t}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  {detailsLoading ? (
                    <div className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                      Loading character records…
                    </div>
                  ) : charVisible.length ? (
                    <>
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-10 xl:grid-cols-12">
                        {charVisible.slice(0, 91).map((r, i) => {
                          const g = glyph(
                            r.type === "extra" ? r.typed : r.expected,
                          );
                          const space = g === "␣";
                          const cls =
                            r.type === "incorrect"
                              ? "border-rose-200 bg-rose-50 text-rose-800"
                              : r.type === "extra"
                                ? "border-violet-200 bg-violet-50 text-violet-800"
                                : space
                                  ? "border-amber-300 bg-amber-50 text-amber-900"
                                  : "border-slate-200 bg-slate-50 text-slate-900";
                          return (
                            <div
                              key={`${r.type}-${r.index}-${i}`}
                              className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center ${cls}`}
                            >
                              <span className="font-mono text-[10px] text-slate-400">
                                #{r.index}
                              </span>
                              <span className="my-0.5 font-mono text-lg font-extrabold">
                                {g}
                              </span>
                              <span className="text-[9px] font-bold text-slate-400">
                                {r.type}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="w-full border-collapse text-left text-xs sm:text-sm">
                          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                            <tr>
                              {[
                                "#",
                                "Unit",
                                "Type",
                                "Character index",
                                "Expected glyph",
                                "Typed",
                              ].map((h) => (
                                <th
                                  key={h}
                                  className="px-4 py-2.5 font-semibold"
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {charVisible.slice(0, rowLimit).map((r, i) => (
                              <tr
                                key={`${r.type}-${r.index}-${i}`}
                                className="hover:bg-slate-50"
                              >
                                <td className="px-4 py-2.5 font-mono text-slate-500">
                                  {i + 1}
                                </td>
                                <td className="px-4 py-2.5">
                                  <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                                    CHARACTER
                                  </span>
                                </td>
                                <td
                                  className={`px-4 py-2.5 font-mono text-xs font-semibold ${r.type === "incorrect" ? "text-rose-700" : r.type === "missing" ? "text-amber-700" : "text-violet-700"}`}
                                >
                                  {r.type}
                                </td>
                                <td className="px-4 py-2.5 font-mono font-bold text-slate-800">
                                  #{r.index}
                                </td>
                                <td className="px-4 py-2.5">
                                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono font-bold text-slate-900">
                                    {glyph(r.expected)}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 font-mono text-xs text-rose-600">
                                  {glyph(r.typed)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {charVisible.length > rowLimit && (
                          <div className="border-t border-slate-100 p-3 text-center">
                            <button
                              type="button"
                              onClick={() => setRowLimit((n) => n + ROW_STEP)}
                              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50"
                            >
                              Show more ({charVisible.length - rowLimit} left)
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="p-8 text-center">
                      <CheckCircle2
                        className="mx-auto text-emerald-500"
                        size={28}
                      />
                      <p className="mt-2 font-bold text-slate-800">
                        No character records in this category
                      </p>
                      <p className="mt-1 text-sm text-slate-500">
                        The result API returned no CHARACTER-level records here.
                      </p>
                    </div>
                  )}
                </Panel>
              </section>
            )}

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setPage("analytics");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <BarChart3 size={16} /> View Analytics
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
