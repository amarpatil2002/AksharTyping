import { useMemo, useState, type ReactNode } from "react";
import { SkeletonRows } from "../../../components/ui/Skeleton";
import { useNavigate } from "react-router-dom";
import { typingResultsApi } from "../services/typingResultApi";
import type { PageParams, ResultRow } from "../types/typingResults.types";
import {
  CARD,
  PATHS,
  PageShell,
  Status,
  day,
  expiresIn,
  num,
  pct,
  time,
  useAsync,
} from "./shared";

const PAGE_SIZE = 10;

type SortField = "exam" | "date" | "speed" | "accuracy" | "marks" | "result";

type SortOrder = "asc" | "desc";

const field =
  "rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500";

const pager =
  "h-7 min-w-7 rounded-md border px-2 text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40";

function Bar({ percent, color }: { percent: number; color: string }) {
  return (
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
      <div
        className={`h-full rounded-full ${color}`}
        style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  );
}

const passedOf = (row: ResultRow) => row.qualification?.passed ?? row.qualified;

function tone(passed: boolean | null) {
  if (passed == null)
    return {
      label: "Not calculated",
      pill: "bg-slate-100 text-slate-600 border-slate-200",
      dot: "bg-slate-400",
      strip: "bg-slate-300",
    };

  return passed
    ? {
        label: "Qualified",
        pill: "bg-emerald-50 text-emerald-700 border-emerald-200",
        dot: "bg-emerald-500",
        strip: "bg-emerald-500",
      }
    : {
        label: "Not qualified",
        pill: "bg-rose-50 text-rose-700 border-rose-200",
        dot: "bg-rose-500",
        strip: "bg-rose-500",
      };
}

function Pill({ passed }: { passed: boolean | null }) {
  const t = tone(passed);

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-bold ${t.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
      {t.label}
    </span>
  );
}

function Tags({ row }: { row: ResultRow }) {
  const layout = row.keyboardLayout ?? row.keystrokes?.keyboardLayout;

  const chip =
    "rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-xs font-semibold text-slate-600";

  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
      <span className={`${chip} capitalize`}>{row.language}</span>

      {layout && <span className={`${chip} font-mono`}>{layout}</span>}

      {row.examCode && (
        <span className="font-mono text-xs text-slate-400">
          {row.examCode}
        </span>
      )}

      {row.isDemo && (
        <span className="rounded-md border border-amber-200 bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-800">
          DEMO{row.expiresAt ? ` • ${expiresIn(row.expiresAt)}` : ""}
        </span>
      )}
    </div>
  );
}

function Speed({ row }: { row: ResultRow }) {
  const { value, required, unit = "WPM", passed } = row.speed ?? {};

  const percent = value != null && required ? (value / required) * 100 : null;

  const gap = value != null && required ? value - required : null;

  const bar = passed
    ? "bg-emerald-500"
    : passedOf(row)
      ? "bg-indigo-500"
      : "bg-rose-400";

  return (
    <div className="w-full min-w-28 max-w-48 tabular-nums">
      <div className="flex items-baseline gap-1">
        <span className="text-sm font-bold text-slate-900">{num(value)}</span>

        <span className="text-xs font-semibold text-slate-400">{unit}</span>
      </div>

      {percent != null && <Bar percent={percent} color={bar} />}

      <div className="mt-1 flex justify-between gap-2 text-xs text-slate-500">
        <span>Required {required ?? "—"}</span>

        {gap != null && (
          <span
            className={`font-semibold ${
              gap >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {gap >= 0 ? "+" : "−"}
            {Math.abs(gap).toFixed(1)}
          </span>
        )}
      </div>
    </div>
  );
}

function Accuracy({ row }: { row: ResultRow }) {
  return (
    <div className="w-full max-w-40 tabular-nums">
      <div className="text-sm font-bold text-slate-800">
        {pct(row.accuracy)}
      </div>

      {row.accuracy != null && (
        <Bar percent={row.accuracy} color="bg-amber-400" />
      )}

      <div className="mt-1 text-xs text-slate-500">
        <span className="font-semibold text-rose-600">
          {row.fullMistakes ?? "—"} full
        </span>{" "}
        · {row.halfMistakes ?? "—"} half
      </div>
    </div>
  );
}

function Marks({ row }: { row: ResultRow }) {
  if (row.marks?.obtained == null)
    return <span className="text-xs text-slate-400">No marks</span>;

  const failed = row.marks.passed === false && !passedOf(row);
  const { obtained, maximum } = row.marks;

  return (
    <div className="w-full max-w-40 tabular-nums">
      <div
        className={`text-sm font-bold ${
          failed ? "text-rose-700" : "text-slate-800"
        }`}
      >
        {row.marks.obtained}{" "}
        <span className="font-medium text-slate-400">
          / {row.marks.maximum ?? "—"}
        </span>
      </div>

      {maximum ? (
        <Bar
          percent={(obtained / maximum) * 100}
          color={failed ? "bg-rose-400" : "bg-violet-400"}
        />
      ) : null}

      <div className="mt-1 text-xs text-slate-500">
        Min {row.marks.minimumPassingMarks ?? "—"}
      </div>
    </div>
  );
}

const When = ({ row }: { row: ResultRow }) => (
  <>
    <div className="text-xs font-semibold text-slate-800">
      {day(row.createdAt)}
    </div>

    <div className="mt-0.5 text-xs text-slate-500">
      {time(row.createdAt)} · {Math.floor(row.elapsedSeconds / 60)}m{" "}
      {Math.round(row.elapsedSeconds % 60)}s
    </div>
  </>
);

function Stat({
  label,
  value,
  note,
  accent,
}: {
  label: string;
  value: ReactNode;
  note: string;
  accent: string;
}) {
  return (
    <div className={`${CARD} relative overflow-hidden px-4 py-2.5`}>
      <span className={`absolute inset-y-0 left-0 w-1 ${accent}`} />

      <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>

      <div className="mt-0.5 text-xl font-extrabold tabular-nums text-slate-900">
        {value}
      </div>

      <div className="text-xs text-slate-500">{note}</div>
    </div>
  );
}

function SortHeader({
  label,
  field,
  sortBy,
  sortOrder,
  onSort,
}: {
  label: string;
  field: SortField;
  sortBy: SortField;
  sortOrder: SortOrder;
  onSort: (field: SortField) => void;
}) {
  const active = sortBy === field;

  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      aria-label={`Sort by ${label}, ${
        active
          ? sortOrder === "asc"
            ? "currently ascending"
            : "currently descending"
          : "not currently sorted"
      }`}
      className="inline-flex items-center gap-1 whitespace-nowrap cursor-pointer hover:text-indigo-600 transition-colors"
    >
      {label}

      <span className="inline-flex flex-col -space-y-1">
        <span
          className={`text-xs leading-[9px] ${
            active && sortOrder === "asc" ? "text-indigo-600" : "text-slate-300"
          }`}
        >
          ▲
        </span>

        <span
          className={`text-xs leading-[9px] ${
            active && sortOrder === "desc"
              ? "text-indigo-600"
              : "text-slate-300"
          }`}
        >
          ▼
        </span>
      </span>
    </button>
  );
}

function pageList(current: number, total: number): (number | "…")[] {
  const pages = [...new Set([1, current - 1, current, current + 1, total])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);

  return pages.flatMap((p, i) =>
    i > 0 && p - pages[i - 1] > 1 ? (["…", p] as const) : [p],
  );
}

function sortRows(items: ResultRow[], sortBy: SortField, sortOrder: SortOrder) {
  const result = [...items];
  const multiplier = sortOrder === "asc" ? 1 : -1;

  result.sort((a, b) => {
    let valueA: string | number | null = null;
    let valueB: string | number | null = null;

    switch (sortBy) {
      case "date":
        valueA = new Date(a.createdAt).getTime();
        valueB = new Date(b.createdAt).getTime();
        break;

      case "speed":
        valueA = a.speed?.value ?? null;
        valueB = b.speed?.value ?? null;
        break;

      case "accuracy":
        valueA = a.accuracy ?? null;
        valueB = b.accuracy ?? null;
        break;

      case "marks":
        valueA = a.marks?.obtained ?? null;
        valueB = b.marks?.obtained ?? null;
        break;

      case "result":
        valueA = passedOf(a) ? 1 : 0;
        valueB = passedOf(b) ? 1 : 0;
        break;

      case "exam":
        valueA = a.exam ?? "";
        valueB = b.exam ?? "";
        break;
    }

    // Keep missing values at the bottom in both directions.
    if (valueA === null) return valueB === null ? 0 : 1;
    if (valueB === null) return -1;

    if (typeof valueA === "string" && typeof valueB === "string") {
      return valueA.localeCompare(valueB) * multiplier;
    }

    return ((valueA as number) - (valueB as number)) * multiplier;
  });

  return result;
}

export function HistoryPage() {
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState<SortField>("date");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const params: PageParams = {
    page,
    limit: PAGE_SIZE,
  };

  const { data, loading, error, retry } = useAsync(
    () => typingResultsApi.getHistory(params),
    JSON.stringify(params),
  );

  const items = data?.items ?? [];

  const sortedItems = useMemo(
    () => sortRows(items, sortBy, sortOrder),
    [items, sortBy, sortOrder],
  );

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder(field === "exam" ? "asc" : "desc");
    }
  };

  const from = data && data.total > 0 ? (data.page - 1) * data.limit + 1 : 0;

  const to = data ? Math.min(data.page * data.limit, data.total) : 0;

  const speeds = sortedItems.flatMap((r) =>
    r.speed?.value == null ? [] : [r.speed.value],
  );

  const accuracies = sortedItems.flatMap((r) =>
    r.accuracy == null ? [] : [r.accuracy],
  );

  const open = (row: ResultRow) => navigate(PATHS.result(row.id));

  const message = !data ? (
    loading ? (
      <SkeletonRows rows={PAGE_SIZE} label="Loading attempts" />
    ) : (
      <Status loading={loading} error={error} retry={retry} />
    )
  ) : items.length === 0 ? (
    <div className="px-4 py-12 text-center">
      <p className="text-base font-bold text-slate-900">
        You have no attempts yet
      </p>

      <p className="mt-1 text-sm text-slate-500">
        Take your first mock test to see your results here.
      </p>

      <button
        onClick={() => navigate(PATHS.newTest)}
        className="mt-5 cursor-pointer rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
      >
        Start a test
      </button>
    </div>
  ) : null;

  return (
    <PageShell>
      {/* Header */}

      {/* Dashboard */}
      <button
        onClick={() => navigate(PATHS.dashboard)}
        className="cursor-pointer rounded px-1 py-0.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
      >
        ← Dashboard
      </button>

      {/* Summary cards */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Attempts"
          accent="bg-indigo-400"
          value={data ? data.total : "—"}
          note="In your history"
        />

        <Stat
          label="Best speed"
          accent="bg-emerald-400"
          value={speeds.length ? num(Math.max(...speeds)) : "—"}
          note="On this page"
        />

        <Stat
          label="Avg accuracy"
          accent="bg-amber-400"
          value={
            accuracies.length
              ? pct(
                  accuracies.reduce((a, b) => a + b, 0) / accuracies.length,
                  1,
                )
              : "—"
          }
          note="On this page"
        />

        <Stat
          label="Qualified"
          accent="bg-violet-400"
          value={
            items.length
              ? `${items.filter((r) => passedOf(r)).length}/${items.length}`
              : "—"
          }
          note="On this page"
        />
      </section>

      {/* Results */}
      <section
        className={`${CARD} overflow-hidden transition-opacity ${
          data && loading ? "opacity-60" : ""
        }`}
        aria-busy={loading}
      >
        {/* Table on large screens */}
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-400">
                <th className="w-[30%] px-4 py-2 first:pl-5">
                  <SortHeader
                    label="Exam"
                    field="exam"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                </th>

                <th className="w-[11%] px-4 py-2">
                  <SortHeader
                    label="Date"
                    field="date"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                </th>

                <th className="w-[18%] px-4 py-2">
                  <SortHeader
                    label="Net speed"
                    field="speed"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                </th>

                <th className="w-[13%] px-4 py-2">
                  <SortHeader
                    label="Accuracy"
                    field="accuracy"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                </th>

                <th className="w-[13%] px-4 py-2">
                  <SortHeader
                    label="Marks"
                    field="marks"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                </th>

                <th className="w-[9%] px-4 py-2">
                  <SortHeader
                    label="Result"
                    field="result"
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                </th>

                <th className="px-4 py-2">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {sortedItems.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => open(row)}
                  className="group cursor-pointer transition-colors hover:bg-indigo-50/40"
                >
                  <td className="relative py-3 pl-5 pr-4">
                    <span
                      className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${
                        tone(passedOf(row)).strip
                      }`}
                    />

                    <div className="text-sm font-bold text-slate-900">
                      {row.exam ?? "Untitled exam"}
                    </div>

                    <Tags row={row} />
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <When row={row} />
                  </td>

                  <td className="px-4 py-3">
                    <Speed row={row} />
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <Accuracy row={row} />
                  </td>

                  <td className="whitespace-nowrap px-4 py-3">
                    <Marks row={row} />
                  </td>

                  <td className="px-4 py-3">
                    <Pill passed={passedOf(row)} />
                  </td>

                  <td className="px-4 py-2 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        open(row);
                      }}
                      aria-label={`View result for ${
                        row.exam ?? "this attempt"
                      }`}
                      className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-indigo-700 transition group-hover:border-indigo-600 group-hover:bg-indigo-600 group-hover:text-white cursor-pointer"
                    >
                      View →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {message}

        {/* Cards on phones and tablets */}
        <ul className="divide-y divide-slate-100 lg:hidden">
          {sortedItems.map((row) => (
            <li key={row.id} className="relative space-y-3 p-4 pl-5">
              <span
                className={`absolute inset-y-4 left-0 w-1 rounded-r-full ${
                  tone(passedOf(row)).strip
                }`}
              />

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900">
                    {row.exam ?? "Untitled exam"}
                  </div>

                  <Tags row={row} />
                </div>

                <Pill passed={passedOf(row)} />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Speed row={row} />
                <Accuracy row={row} />
                <Marks row={row} />

                <div>
                  <When row={row} />
                </div>
              </div>

              <button
                onClick={() => open(row)}
                className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
              >
                View result →
              </button>
            </li>
          ))}
        </ul>

        {/* Pagination */}
        {data && items.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-2 text-xs text-slate-600 sm:flex-row">
            <span>
              Showing{" "}
              <strong>
                {from}–{to}
              </strong>{" "}
              of <strong>{data.total}</strong> attempts
            </span>

            <nav className="flex items-center gap-1.5" aria-label="Pages">
              <button
                className={`${pager} border-slate-200 bg-white`}
                disabled={loading || !data.hasPreviousPage}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>

              {pageList(data.page, Math.max(1, data.totalPages)).map((p, i) =>
                p === "…" ? (
                  <span key={`gap-${i}`} className="px-1 text-slate-400">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    disabled={loading}
                    onClick={() => setPage(p)}
                    aria-current={p === data.page ? "page" : undefined}
                    className={`${pager} ${
                      p === data.page
                        ? "border-indigo-600 bg-indigo-600 text-white"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    {p}
                  </button>
                ),
              )}

              <button
                className={`${pager} border-slate-200 bg-white`}
                disabled={loading || !data.hasNextPage}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </nav>
          </div>
        )}
      </section>
    </PageShell>
  );
}
