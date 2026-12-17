import type { ReactNode } from "react";
import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import type { ChartConfiguration } from "chart.js";
import { typingResultsApi } from "../services/typingResultApi";
import type {
  MistakeSeverity,
  ResultDetail,
  WordErrorItem,
  WordInterval,
  WordSection,
} from "../types/typingResults.types";
import {
  CARD,
  ChartCanvas,
  PATHS,
  PageShell,
  Status,
  day,
  expiresIn,
  int,
  num,
  pct,
  time,
  useAsync,
} from "./shared";

const REASONS: Record<string, string> = {
  MINIMUM_SPEED_NOT_MET: "Net speed is below the required benchmark",
  MINIMUM_PASSING_MARKS_NOT_MET: "Marks are below the minimum passing marks",
};

const SEVERITY_STYLE: Record<MistakeSeverity, string> = {
  FULL: "bg-rose-50 text-rose-700 border-rose-200",
  HALF: "bg-amber-50 text-amber-700 border-amber-200",
  IGNORE: "bg-slate-100 text-slate-500 border-slate-200",
};

const legend = {
  position: "bottom" as const,
  labels: { boxWidth: 10, usePointStyle: true, font: { size: 11 } },
};
const base = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend },
};
const grid = { color: "#F1F5F9" };

const formatDuration = (seconds: number): string => {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
};

/* -------------------------------------------------------------------------- */
/* Small building blocks                                                      */
/* -------------------------------------------------------------------------- */

function Chip({
  children,
  className = "bg-slate-100 text-slate-600 border-slate-200",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${className}`}
    >
      {children}
    </span>
  );
}

function Metric({
  label,
  value,
  unit,
  note,
  tone = "text-slate-900",
  accent = "bg-slate-300",
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  note?: ReactNode;
  tone?: string;
  accent?: string;
}) {
  return (
    <div className={`${CARD} relative overflow-hidden px-4 py-2.5`}>
      <span className={`absolute inset-y-0 left-0 w-1 ${accent}`} />
      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <div
        className={`mt-0.5 flex items-baseline gap-1.5 tabular-nums ${tone}`}
      >
        <span className="text-xl font-extrabold">{value}</span>
        {unit && (
          <span className="text-xs font-semibold text-slate-400">{unit}</span>
        )}
      </div>
      {note && (
        <div className="text-xs text-slate-500 tabular-nums">{note}</div>
      )}
    </div>
  );
}

function ChartBox({
  title,
  subtitle,
  config,
  empty,
  emptyText = "No data for this attempt",
  className = "",
}: {
  emptyText?: string;
  className?: string;
  title: string;
  subtitle: string;
  config: ChartConfiguration;
  empty: boolean;
}) {
  return (
    <div className={`${CARD} min-w-0 p-4 ${className}`}>
      <div className="mb-2">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
      {empty ? (
        <div className="flex h-48 items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-400">
          {emptyText}
        </div>
      ) : (
        <ChartCanvas config={config} className="h-48" />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Charts                                                                     */
/* -------------------------------------------------------------------------- */

/** One interval of the timeline. Accepts metrics nested under `word` or flat on the item. */
function toPoints(data: ResultDetail) {
  return (data.analytics?.speedTimeline ?? []).map((item) => {
    const flat = item as typeof item &
      WordInterval & { wordAccuracy?: number | null };
    const w: WordInterval = item.word ?? flat;
    const seconds = item.intervalSeconds || item.endSeconds - item.startSeconds;
    // Work the speed out from the word count when the server did not store it.
    const perMinute = (n?: number | null) =>
      n != null && seconds > 0 ? Math.round((n * 6000) / seconds) / 100 : null;
    return {
      label: `${formatDuration(item.startSeconds)} – ${formatDuration(item.endSeconds)}`,
      gross: w.grossWpm ?? perMinute(w.typedWords),
      net: w.correctWpm ?? perMinute(w.correctWords),
      accuracy: w.accuracy ?? flat.wordAccuracy ?? null,
      correct: w.correctWords ?? null,
      incorrect: w.incorrectWords ?? null,
    };
  });
}

function Charts({ data }: { data: ResultDetail }) {
  const configs = useMemo(() => {
    const { netSpeed, mistakePenalty } = data.metrics;
    const summary = data.word?.summary ?? null;
    const points = toPoints(data);
    const speeds = points.flatMap((p) => (p.net == null ? [] : [p.net]));
    const single = points.length === 1;

    let mistakes = Object.entries(mistakePenalty.byType ?? {}) as [
      string,
      number,
    ][];
    if (mistakes.length === 0) {
      const counts: Record<string, number> = {};
      data.word?.mistakeRecords.forEach(
        (r) => (counts[r.type] = (counts[r.type] ?? 0) + 1),
      );
      mistakes = Object.entries(counts);
    }
    mistakes = mistakes.filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);

    const area = {
      fill: "origin",
      tension: 0.35,
      pointRadius: single ? 5 : 3,
      pointHoverRadius: 6,
    };
    const timeline = {
      type: "line",
      data: {
        labels: points.map((p) => p.label),
        datasets: [
          {
            label: "Net WPM",
            data: points.map((p) => p.net),
            borderColor: "#4F46E5",
            backgroundColor: "rgba(79,70,229,0.28)",
            pointBackgroundColor: "#4F46E5",
            borderWidth: 2.5,
            ...area,
          },
          {
            label: "Gross WPM",
            data: points.map((p) => p.gross),
            borderColor: "#A5B4FC",
            backgroundColor: "rgba(165,180,252,0.22)",
            pointBackgroundColor: "#A5B4FC",
            borderWidth: 2,
            ...area,
          },
          ...(netSpeed.required != null
            ? [
                {
                  label: "Required",
                  data: points.map(() => netSpeed.required),
                  borderColor: "#10B981",
                  backgroundColor: "#10B981",
                  borderWidth: 2,
                  borderDash: [6, 4],
                  pointRadius: single ? 4 : 0,
                  fill: false,
                },
              ]
            : []),
        ],
      },
      options: {
        ...base,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend,
          tooltip: {
            callbacks: {
              afterBody: (items: { dataIndex: number }[]) => {
                const p = points[items[0]?.dataIndex];
                if (!p) return [];
                return [
                  p.correct != null ? `Correct words: ${p.correct}` : "",
                  p.incorrect != null ? `Incorrect words: ${p.incorrect}` : "",
                  p.accuracy != null ? `Accuracy: ${pct(p.accuracy)}` : "",
                ].filter(Boolean);
              },
            },
          },
        },
        scales: {
          y: { beginAtZero: true, grid, title: { display: true, text: "WPM" } },
          x: { grid: { display: false }, ticks: { font: { size: 10 } } },
        },
      },
    } as ChartConfiguration;

    const comparisonRows = [
      { label: "Gross", value: netSpeed.gross, color: "#CBD5E1" },
      { label: "Net", value: netSpeed.value, color: "#4F46E5" },
      { label: "Required", value: netSpeed.required, color: "#10B981" },
    ].filter((r) => r.value != null);
    const comparison: ChartConfiguration = {
      type: "bar",
      data: {
        labels: comparisonRows.map((r) => r.label),
        datasets: [
          {
            label: netSpeed.unit,
            data: comparisonRows.map((r) => r.value),
            backgroundColor: comparisonRows.map((r) => r.color),
            borderRadius: 8,
          },
        ],
      },
      options: {
        ...base,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid },
          x: { grid: { display: false } },
        },
      },
    };

    const counts = summary
      ? [
          summary.correctWords,
          summary.incorrectWords,
          summary.missingWords,
          summary.extraWords,
        ]
      : [];
    const breakdown: ChartConfiguration = {
      type: "doughnut",
      data: {
        labels: ["Correct", "Incorrect", "Missing", "Extra"].map(
          (name, i) => `${name} (${counts[i] ?? 0})`,
        ),
        datasets: [
          {
            data: counts,
            backgroundColor: ["#10B981", "#F43F5E", "#CBD5E1", "#F59E0B"],
            borderWidth: 2,
            borderColor: "#FFFFFF",
            hoverOffset: 4,
          },
        ],
      },
      options: { ...base, cutout: "62%" } as ChartConfiguration["options"],
    };

    const byType: ChartConfiguration = {
      type: "bar",
      data: {
        labels: mistakes.map(([type]) => type.replace(/_/g, " ").toLowerCase()),
        datasets: [
          {
            label: "Mistakes",
            data: mistakes.map(([, n]) => n),
            backgroundColor: "#F43F5E",
            borderRadius: 6,
          },
        ],
      },
      options: {
        ...base,
        indexAxis: "y",
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, ticks: { precision: 0 }, grid },
          y: { grid: { display: false } },
        },
      },
    };

    return {
      timeline,
      comparison,
      breakdown,
      byType,
      hasTimeline: points.some((p) => p.net != null || p.gross != null),
      timelineNote: speeds.length
        ? `Average ${num(speeds.reduce((a, b) => a + b, 0) / speeds.length)} • Best ${num(Math.max(...speeds))} • Lowest ${num(Math.min(...speeds))} net WPM`
        : "Net and gross WPM per interval",
      hasSummary: Boolean(summary),
      hasMistakes: mistakes.length > 0,
    };
  }, [data]);

  return (
    <section className="grid grid-cols-1 gap-3 lg:grid-cols-6">
      <ChartBox
        className="lg:col-span-4"
        title="Speed Over Time"
        subtitle={configs.timelineNote}
        config={configs.timeline}
        empty={!configs.hasTimeline}
        emptyText="The server sent no interval data for this attempt"
      />
      <ChartBox
        className="lg:col-span-2"
        title="Your Speed vs Required"
        subtitle="Whole attempt"
        config={configs.comparison}
        empty={data.metrics.netSpeed.value == null}
      />
      <ChartBox
        className="lg:col-span-3"
        title="Word Breakdown"
        subtitle="Correct, incorrect, missing and extra"
        config={configs.breakdown}
        empty={!configs.hasSummary}
      />
      <ChartBox
        className="lg:col-span-3"
        title="Mistakes by Type"
        subtitle="What to practise first"
        config={configs.byType}
        empty={!configs.hasMistakes}
        emptyText="No mistakes in this attempt"
      />
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Accuracy by passage section                                                */
/* -------------------------------------------------------------------------- */

// No red here: a weak part of the passage does not mean the attempt failed.
function sectionTone(part: WordSection) {
  if (!part.typedWords)
    return {
      label: "Not reached",
      ring: "#CBD5E1",
      box: "border-slate-200 bg-slate-50",
      pill: "bg-slate-200 text-slate-600",
    };
  if (part.accuracy >= 90)
    return {
      label: "Strong",
      ring: "#10B981",
      box: "border-emerald-200 bg-emerald-50/60",
      pill: "bg-emerald-100 text-emerald-800",
    };
  if (part.accuracy >= 75)
    return {
      label: "Good",
      ring: "#6366F1",
      box: "border-indigo-200 bg-indigo-50/60",
      pill: "bg-indigo-100 text-indigo-800",
    };
  return {
    label: "Practise",
    ring: "#F59E0B",
    box: "border-amber-200 bg-amber-50/60",
    pill: "bg-amber-100 text-amber-800",
  };
}

function Ring({ value, color }: { value: number | null; color: string }) {
  const length = 2 * Math.PI * 42;
  const filled = (Math.max(0, Math.min(100, value ?? 0)) / 100) * length;
  return (
    <div className="relative h-20 w-20">
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="#E2E8F0"
          strokeWidth="9"
        />
        {filled > 0 && (
          <circle
            cx="50"
            cy="50"
            r="42"
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${filled} ${length}`}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-base font-bold tabular-nums text-slate-900">
        {value == null ? "—" : `${Math.round(value)}%`}
      </span>
    </div>
  );
}

function PassageSections({ parts }: { parts: WordSection[] }) {
  if (parts.length === 0) return null;
  const typed = parts.filter((p) => p.typedWords > 0);
  const ranked = [...typed].sort((a, b) => b.accuracy - a.accuracy);
  const best = ranked[0];
  const weakest = ranked[ranked.length - 1];

  return (
    <section className={`${CARD} space-y-3 p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Accuracy by Passage Section
          </h3>
          <p className="text-xs text-slate-500">
            How accuracy changed across the passage
          </p>
        </div>
        {best && weakest && best.accuracy !== weakest.accuracy && (
          <div className="flex flex-wrap gap-2">
            <Chip className="border-emerald-200 bg-emerald-50 text-emerald-700">
              Best: Part {best.section} • {pct(best.accuracy)}
            </Chip>
            <Chip className="border-amber-200 bg-amber-50 text-amber-800">
              Weakest: Part {weakest.section} • {pct(weakest.accuracy)}
            </Chip>
          </div>
        )}
      </div>

      <ol className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {parts.map((part) => {
          const tone = sectionTone(part);
          return (
            <li
              key={part.section}
              className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center ${tone.box}`}
            >
              <div className="flex w-full flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-bold text-slate-700">
                  Part {part.section}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-bold ${tone.pill}`}
                >
                  {tone.label}
                </span>
              </div>
              <Ring
                value={part.typedWords ? part.accuracy : null}
                color={tone.ring}
              />
              <div className="text-xs tabular-nums text-slate-600">
                <div>
                  <strong className="text-slate-900">
                    {part.correctWords}
                  </strong>{" "}
                  of {part.expectedWords} words correct
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {part.incorrectWords} wrong • {part.missingWords} missed •{" "}
                  {part.extraWords} extra
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Diff viewer + mistakes                                                     */
/* -------------------------------------------------------------------------- */

function ErrorChip({ item }: { item: WordErrorItem }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs">
      <span className="font-mono text-xs text-slate-400">
        #{item.index}
      </span>
      <span className="font-semibold text-rose-600 line-through">
        {item.typed ?? item.word}
      </span>
      {item.expected ? (
        <>
          <span className="text-slate-400">→</span>
          <span className="rounded bg-emerald-100 px-1.5 font-bold text-emerald-700">
            {item.expected}
          </span>
        </>
      ) : (
        <span className="text-slate-500">extra</span>
      )}
    </span>
  );
}

function WordReport({ data }: { data: ResultDetail }) {
  const word = data.word;
  if (!word) return null;

  const errors = [...word.incorrect, ...word.extra].sort(
    (a, b) => a.index - b.index,
  );
  const records = word.mistakeRecords;
  const frequent = word.frequentErrors.slice(0, 6);

  return (
    <section className="grid grid-cols-1 gap-3 lg:grid-cols-5">
      {/* Word diff */}
      <div className={`${CARD} min-w-0 space-y-3 p-4 lg:col-span-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Word-by-Word Review
            </h3>
            <p className="text-xs text-slate-500">
              Incorrect and extra words. The untyped part is collapsed.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm border border-emerald-400 bg-emerald-200" />
              Correct {word.summary.correctWords}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-sm border border-rose-400 bg-rose-200" />
              Incorrect {word.summary.incorrectWords}
            </span>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {errors.length > 0 ? (
              errors.map((e, i) => (
                <ErrorChip key={`${e.index}-${i}`} item={e} />
              ))
            ) : (
              <span className="text-xs font-medium text-emerald-700">
                No incorrect or extra words. Clean run.
              </span>
            )}
          </div>

          {word.missing && word.missing.count > 0 && (
            <div className="space-y-2 border-t border-slate-200/80 pt-3">
              <Chip>+{word.missing.count} words not typed</Chip>
              <p className="select-none text-xs italic text-slate-400">
                {word.missing.tailPreview}
              </p>
            </div>
          )}
        </div>

        {frequent.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Most repeated mistakes
            </h4>
            <div className="flex flex-wrap gap-2">
              {frequent.map((f) => (
                <Chip
                  key={f.word}
                  className="border-indigo-200 bg-indigo-50 text-indigo-700"
                >
                  {f.word} ×{f.count}
                </Chip>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mistake table */}
      <div className={`${CARD} min-w-0 space-y-3 p-4 lg:col-span-2`}>
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Mistake Details</h3>
          <Chip>{word.mistakeRecordCount} records</Chip>
        </div>
        <div className="max-h-96 overflow-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 bg-slate-50">
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Expected</th>
                <th className="px-3 py-2">Typed</th>
                <th className="px-3 py-2">Type</th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-8 text-center text-xs text-slate-400"
                  >
                    No mistakes logged for this attempt.
                  </td>
                </tr>
              ) : (
                records.map((r, i) => (
                  <tr
                    key={i}
                    className="border-b border-slate-100 text-xs last:border-0"
                  >
                    <td className="px-3 py-2.5 font-mono text-slate-400">
                      {r.index == null ? "—" : r.index}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono font-bold text-emerald-800">
                        {r.expected || "∅"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="rounded bg-rose-100 px-2 py-0.5 font-mono font-bold text-rose-800">
                        {r.typed || "∅"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold ${SEVERITY_STYLE[r.severity]}`}
                        title={r.type}
                      >
                        {r.type.replace(/_/g, " ").toLowerCase()}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Report                                                                     */
/* -------------------------------------------------------------------------- */

function Report({ data }: { data: ResultDetail }) {
  const { scorecard: card, metrics } = data;
  const passed = card.qualification.passed;
  const reasons = card.qualification.reasons ?? [];
  const ks = metrics.keystrokes;
  const hasWord = data.sections.includes("word") && Boolean(data.word);

  const required = metrics.netSpeed.required;
  const net = metrics.netSpeed.value;
  const speedRatio =
    net != null && required ? Math.min(100, (net / required) * 100) : null;
  // Some exams qualify on marks, so a qualified attempt is never shown in red.
  const speedOk = passed && !card.speed?.passed ? null : card.speed?.passed;

  const status =
    passed == null
      ? {
          label: "Not calculated",
          cls: "bg-slate-100 text-slate-700 border-slate-200",
          bar: "bg-slate-300",
        }
      : passed
        ? {
            label: "Qualified",
            cls: "bg-emerald-100 text-emerald-800 border-emerald-200",
            bar: "bg-emerald-500",
          }
        : {
            label: "Not qualified",
            cls: "bg-rose-100 text-rose-800 border-rose-200",
            bar: "bg-rose-500",
          };

  const hasMarks = metrics.marks?.obtained != null;

  return (
    <div className="space-y-3">
      {/* Header */}
      <section className={`${CARD} relative overflow-hidden`}>
        <span className={`absolute inset-x-0 top-0 h-0.5 ${status.bar}`} />
        <div className="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold text-slate-900">
                {card.exam ?? "Exam result"}
              </h1>
              <Chip className={status.cls}>{status.label}</Chip>
              {card.examCode && (
                <Chip className="font-mono">{card.examCode}</Chip>
              )}
              {card.isDemo && (
                <Chip className="border-amber-200 bg-amber-100 text-amber-800">
                  Demo{card.expiresAt ? ` • ${expiresIn(card.expiresAt)}` : ""}
                </Chip>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
              <span>
                {day(card.createdAt)} • {time(card.createdAt)}
              </span>
              <span>Duration {formatDuration(card.elapsedSeconds)}</span>
              {card.keyboardLayout && <span>{card.keyboardLayout}</span>}
              <span className="capitalize">{card.language}</span>
              {card.authority && <span>{card.authority}</span>}
            </div>
          </div>

          {/* Net vs required */}
          <div className="w-full shrink-0 md:w-64">
            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span
                className={`text-xl font-extrabold ${
                  speedOk == null
                    ? "text-slate-900"
                    : speedOk
                      ? "text-emerald-600"
                      : "text-rose-600"
                }`}
              >
                {num(net)}{" "}
                <span className="text-xs font-semibold text-slate-400">
                  net {metrics.netSpeed.unit}
                </span>
              </span>
              <span className="text-xs text-slate-500">
                Required {required ?? "—"}
              </span>
            </div>
            {speedRatio != null && (
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full ${speedOk == null ? "bg-indigo-500" : speedOk ? "bg-emerald-500" : "bg-rose-500"}`}
                  style={{ width: `${speedRatio}%` }}
                />
              </div>
            )}
            <p className="mt-1 text-xs text-slate-500">
              Gross {num(metrics.netSpeed.gross)} {metrics.netSpeed.unit}
            </p>
          </div>
        </div>

        {card.verificationIssue && (
          <p className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
            Unverified attempt:{" "}
            {card.verificationIssue.reason ?? card.verificationIssue.status}
          </p>
        )}

        {passed === false && reasons.length > 0 && (
          <div className="border-t border-rose-100 bg-rose-50/60 px-4 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-700">
                Why not qualified
              </span>
              {reasons.map((r) => (
                <Chip
                  key={r}
                  className="border-rose-200 bg-white text-rose-700"
                >
                  {REASONS[r] ?? r.replace(/_/g, " ").toLowerCase()}
                </Chip>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* KPIs */}
      <section
        className={`grid grid-cols-2 gap-3 ${hasMarks ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}
      >
        <Metric
          label="Typed accuracy"
          value={pct(metrics.typedAccuracy.value)}
          accent="bg-emerald-400"
          note={`Passage accuracy ${pct(metrics.typedAccuracy.passageAccuracy)}`}
        />
        {hasMarks && (
          <Metric
            label="Marks"
            value={metrics.marks?.obtained ?? "—"}
            unit={`/ ${metrics.marks?.maximum ?? "—"}`}
            accent={
              metrics.marks?.passed === false && !passed
                ? "bg-rose-400"
                : "bg-emerald-400"
            }
            note={`Minimum ${metrics.marks?.minimumPassingMarks ?? "—"}`}
          />
        )}
        <Metric
          label="Mistakes"
          value={metrics.mistakePenalty.full}
          unit={`full • ${metrics.mistakePenalty.half} half`}
          accent="bg-amber-400"
          note={`${metrics.mistakePenalty.penalised} penalised`}
        />
        <Metric
          label="Keystrokes"
          value={pct(ks?.keystrokeAccuracy)}
          accent="bg-violet-400"
          note={
            ks
              ? `${int(ks.typedKeystrokes)} typed • ${int(ks.grossKdph)} KDPH`
              : "Not recorded"
          }
        />
      </section>

      <Charts data={data} />
      <PassageSections parts={data.word?.quartiles ?? []} />

      {hasWord ? (
        <WordReport data={data} />
      ) : (
        <div className={`${CARD} p-8 text-center text-sm text-slate-500`}>
          A detailed word report is not available for this exam type.
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export function ResultDetailPage() {
  const navigate = useNavigate();
  const { id = "" } = useParams<{ id: string }>();
  const { data, loading, error, retry, key } = useAsync(
    () => typingResultsApi.getResultById(id),
    id,
  );
  const current = data && key === id ? data : null;

  return (
    <PageShell>
      <div>
        <button
          onClick={() => navigate(PATHS.history)}
          className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
        >
          ← History
        </button>
      </div>

      {current ? (
        <Report key={id} data={current} />
      ) : (
        <Status loading={loading} error={error} retry={retry} />
      )}
    </PageShell>
  );
}
