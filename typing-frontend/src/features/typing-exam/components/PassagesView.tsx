import { useMemo, useState, type ReactNode } from "react";
import { SkeletonCard } from "../../../components/ui/Skeleton";
import {
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  LockKeyhole,
  Play,
  Search,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";

import type { TypingPassage } from "../types/typingExam.types";
import { countWords, formatDuration, formatLanguage } from "../utils/format";

const DIFFICULTY_BADGE = {
  EASY: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MEDIUM: "bg-amber-50 text-amber-800 border-amber-200",
  HARD: "bg-rose-50 text-rose-700 border-rose-200",
} as const;

type SourceFilter = "ALL" | "USER" | "SYSTEM";
type AccessFilter = "ALL" | "FREE" | "LOCKED";
type DifficultyFilter = "ALL" | "EASY" | "MEDIUM" | "HARD";

const isCustom = (passage: TypingPassage) => passage.source === "USER";

// A passage coming straight from the create API may only have `id`.
const passageKey = (passage: TypingPassage, index: number) =>
  passage._id ?? (passage as { id?: string }).id ?? `passage-${index}`;

const shortId = (passage: TypingPassage) =>
  (passage._id ?? (passage as { id?: string }).id ?? "").slice(-6);

function formatAdded(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

// ======================================================
// PASSAGES VIEW
// Two separate sections: My Custom Passages, then the Official Exam Bank.
// ======================================================

export interface PassagesViewProps {
  examName: string;
  examId: string;
  durationSeconds: number;
  customPassages: TypingPassage[];
  // True while the user's own passages are still loading.
  customLoading?: boolean;
  systemPassages: TypingPassage[];
  isAuthenticated: boolean;
  startingPassageId: string | null;
  deletingPassageId: string | null;
  startError: string | null;
  onStart: (passage: TypingPassage) => void;
  onDelete: (passage: TypingPassage) => void;
  // Opens the create modal (or sends a guest to login).
  onAddCustom: () => void;
}

export function PassagesView({
  examName,
  examId,
  durationSeconds,
  customPassages,
  customLoading = false,
  systemPassages,
  isAuthenticated,
  startingPassageId,
  deletingPassageId,
  startError,
  onStart,
  onDelete,
  onAddCustom,
}: PassagesViewProps) {
  const [source, setSource] = useState<SourceFilter>("ALL");
  const [difficulty, setDifficulty] = useState<DifficultyFilter>("ALL");
  const [access, setAccess] = useState<AccessFilter>("ALL");
  const [query, setQuery] = useState("");

  const total = customPassages.length + systemPassages.length;
  const freeCount = systemPassages.filter((p) => p.guestAccess === true).length;

  // Same filters, applied to each group on its own.
  const applyFilters = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (list: TypingPassage[]) =>
      list.filter((p) => {
        const unlocked =
          isCustom(p) || isAuthenticated || p.guestAccess === true;
        if (difficulty !== "ALL" && p.difficulty !== difficulty) return false;
        if (access === "FREE" && !unlocked) return false;
        if (access === "LOCKED" && unlocked) return false;
        if (
          q &&
          !p.title.toLowerCase().includes(q) &&
          !p.text.toLowerCase().includes(q)
        )
          return false;
        return true;
      });
  }, [query, difficulty, access, isAuthenticated]);

  const filteredCustom = useMemo(
    () => applyFilters(customPassages),
    [applyFilters, customPassages],
  );
  const filteredSystem = useMemo(
    () => applyFilters(systemPassages),
    [applyFilters, systemPassages],
  );

  const showCustomSection = source !== "SYSTEM";
  const showSystemSection = source !== "USER";
  const nothingVisible =
    (!showCustomSection || filteredCustom.length === 0) &&
    (!showSystemSection || filteredSystem.length === 0);

  const busy = startingPassageId !== null || deletingPassageId !== null;

  return (
    <div className="space-y-6">
      {!isAuthenticated ? (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <LockKeyhole className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-amber-950">
                You are browsing in Guest Mode
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
                {freeCount} passage{freeCount === 1 ? "" : "s"} marked{" "}
                <span className="font-bold">Free Guest Access</span>{" "}
                {freeCount === 1 ? "is" : "are"} unlocked immediately. Login as
                a Candidate to create Custom Passages and unlock the full Member
                Passage Bank.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAddCustom}
            className="whitespace-nowrap rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition-all hover:bg-amber-700"
          >
            Login to Unlock All Passages
          </button>
        </div>
      ) : (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-emerald-950">
                Candidate Authenticated — Full Passage Bank &amp; Custom Creator
                Unlocked
              </h3>
              <p className="text-xs text-emerald-800">
                Create custom practice texts for <strong>{examName}</strong> or
                practice any official difficulty tier.
              </p>
            </div>
          </div>
          <span className="self-start rounded-full bg-emerald-600 px-3 py-1 text-xs font-extrabold text-white sm:self-auto">
            100% Unlocked
          </span>
        </div>
      )}

      {/* Toolbar */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                {examName} — Practice Passages
              </h2>
              <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-500">
                Exam ID: ...{examId.slice(-6)}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {total} total passage{total === 1 ? "" : "s"} (
              {customPassages.length} Personal Custom • {systemPassages.length}{" "}
              Official Bank) · {formatDuration(durationSeconds)} test
            </p>
          </div>

          <button
            type="button"
            onClick={onAddCustom}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-violet-500/20 transition hover:bg-violet-700 sm:text-sm"
          >
            {isAuthenticated ? (
              <FilePlus2 className="h-4 w-4" />
            ) : (
              <LockKeyhole className="h-4 w-4 text-amber-300" />
            )}
            <span>
              {isAuthenticated
                ? "+ Add Custom Passage"
                : "Login to Add Custom Passage"}
            </span>
          </button>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-slate-100 pt-3.5 xl:flex-row xl:items-center">
          {/* Source tabs */}
          <div className="inline-flex flex-wrap items-center self-start rounded-xl border border-slate-200/80 bg-slate-100 p-1 text-xs font-bold">
            <SourceTab
              active={source === "ALL"}
              onClick={() => setSource("ALL")}
              count={total}
              countClass="bg-slate-200 text-slate-700"
            >
              All Passages
            </SourceTab>
            <SourceTab
              active={source === "USER"}
              onClick={() => setSource("USER")}
              count={customPassages.length}
              countClass="bg-violet-100 text-violet-800"
              icon={<User className="h-3.5 w-3.5 text-violet-600" />}
            >
              My Custom Passages
            </SourceTab>
            <SourceTab
              active={source === "SYSTEM"}
              onClick={() => setSource("SYSTEM")}
              count={systemPassages.length}
              countClass="bg-indigo-100 text-indigo-800"
              icon={<ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />}
            >
              Official Exam Bank
            </SourceTab>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-60 sm:flex-initial">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title or passage text..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs font-medium transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as DifficultyFilter)
              }
              aria-label="Filter by difficulty"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">Difficulty: All</option>
              <option value="EASY">EASY</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="HARD">HARD</option>
            </select>
            <select
              value={access}
              onChange={(e) => setAccess(e.target.value as AccessFilter)}
              aria-label="Filter by access"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">Access: All</option>
              <option value="FREE">Free / Unlocked Only</option>
              <option value="LOCKED">Member Locked Only</option>
            </select>
          </div>
        </div>
      </div>

      {startError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <p>{startError}</p>
        </div>
      )}

      {/* ---------------- Section 1: My Custom Passages ---------------- */}
      {showCustomSection && (
        <section className="space-y-3" aria-labelledby="custom-section-title">
          <SectionHeader
            id="custom-section-title"
            icon={<User className="h-4 w-4" />}
            tone="violet"
            title="My Custom Passages"
            subtitle="Passages you created. Only you can see and delete them."
            count={filteredCustom.length}
          />

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            <CreateCustomCard locked={!isAuthenticated} onClick={onAddCustom} />

            {customLoading && (
              <>
                <SkeletonCard lines={4} />
                <SkeletonCard lines={4} />
              </>
            )}

            {!customLoading && filteredCustom.map((passage, index) => (
              <PassageCard
                key={passageKey(passage, index)}
                passage={passage}
                durationSeconds={durationSeconds}
                locked={false}
                starting={startingPassageId === passage._id}
                deleting={deletingPassageId === passage._id}
                disabled={busy}
                onStart={() => onStart(passage)}
                onDelete={() => onDelete(passage)}
              />
            ))}
          </div>

          {isAuthenticated &&
            customPassages.length > 0 &&
            filteredCustom.length === 0 && (
              <EmptyNote>
                None of your custom passages match the current filters.
              </EmptyNote>
            )}
        </section>
      )}

      {/* ---------------- Section 2: Official Exam Bank ---------------- */}
      {showSystemSection && (
        <section className="space-y-3" aria-labelledby="system-section-title">
          <SectionHeader
            id="system-section-title"
            icon={<ShieldCheck className="h-4 w-4" />}
            tone="indigo"
            title="Official Exam Bank"
            subtitle="Ready-made passages that follow this exam's pattern."
            count={filteredSystem.length}
          />

          {filteredSystem.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredSystem.map((passage, index) => (
                <PassageCard
                  key={passageKey(passage, index)}
                  passage={passage}
                  durationSeconds={durationSeconds}
                  locked={!isAuthenticated && passage.guestAccess !== true}
                  starting={startingPassageId === passage._id}
                  deleting={false}
                  disabled={busy}
                  onStart={() => onStart(passage)}
                  onDelete={() => onDelete(passage)}
                />
              ))}
            </div>
          ) : (
            <EmptyNote>
              {systemPassages.length === 0
                ? "No official passages are available for this exam yet."
                : "No official passages match the current filters."}
            </EmptyNote>
          )}
        </section>
      )}

      {nothingVisible && source !== "ALL" && total === 0 && (
        <EmptyNote>No passages are available for this exam yet.</EmptyNote>
      )}
    </div>
  );
}

// ======================================================
// PIECES
// ======================================================

const SECTION_TONES = {
  violet: {
    icon: "bg-violet-100 text-violet-700",
    count: "bg-violet-100 text-violet-800",
  },
  indigo: {
    icon: "bg-indigo-100 text-indigo-700",
    count: "bg-indigo-100 text-indigo-800",
  },
} as const;

function SectionHeader({
  id,
  icon,
  tone,
  title,
  subtitle,
  count,
}: {
  id: string;
  icon: ReactNode;
  tone: keyof typeof SECTION_TONES;
  title: string;
  subtitle: string;
  count: number;
}) {
  const styles = SECTION_TONES[tone];
  return (
    <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${styles.icon}`}
      >
        {icon}
      </span>
      <div className="min-w-0">
        <h3
          id={id}
          className="flex items-center gap-2 text-base font-extrabold text-slate-900"
        >
          {title}
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${styles.count}`}
          >
            {count}
          </span>
        </h3>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
    </div>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
      {children}
    </div>
  );
}

function SourceTab({
  active,
  onClick,
  count,
  countClass,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count: number;
  countClass: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
        active
          ? "bg-white text-slate-900 shadow-sm"
          : "text-slate-600 hover:text-slate-900"
      }`}
    >
      {icon}
      <span>{children}</span>
      <span className={`rounded-full px-1.5 text-xs ${countClass}`}>
        {count}
      </span>
    </button>
  );
}

function CreateCustomCard({
  locked,
  onClick,
}: {
  locked: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[240px] flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-violet-200 bg-violet-50/30 p-6 text-center transition hover:border-violet-400 hover:bg-violet-50/70"
    >
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-200 bg-white text-violet-600 shadow-sm transition group-hover:scale-105">
        {locked ? (
          <LockKeyhole className="h-5 w-5" />
        ) : (
          <FilePlus2 className="h-5 w-5" />
        )}
      </div>
      <span className="text-sm font-extrabold text-violet-950">
        {locked
          ? "Login to Create Custom Passage"
          : "+ Create New Custom Passage"}
      </span>
      <span className="max-w-[220px] text-xs text-slate-500">
        {locked
          ? "Custom passages are saved to your candidate account."
          : "Paste your own article, legal draft, or typing exercise"}
      </span>
    </button>
  );
}

function PassageCard({
  passage,
  durationSeconds,
  locked,
  starting,
  deleting,
  disabled,
  onStart,
  onDelete,
}: {
  passage: TypingPassage;
  durationSeconds: number;
  locked: boolean;
  starting: boolean;
  deleting: boolean;
  disabled: boolean;
  onStart: () => void;
  onDelete: () => void;
}) {
  const custom = isCustom(passage);

  // Custom passages can arrive with 0 counts, so fall back to the text.
  const words = passage.wordCount || countWords(passage.text);
  const keystrokes =
    passage.keystrokeCount || passage.characterCount || passage.text.length;
  const minutes = Math.max(
    1,
    Math.round((passage.estimatedDuration || durationSeconds) / 60),
  );
  const added = formatAdded(passage.createdAt);

  const diffBadge = passage.difficulty
    ? DIFFICULTY_BADGE[passage.difficulty]
    : "bg-slate-100 text-slate-700 border-slate-200";

  const shell = custom
    ? "border-violet-200/90 border-t-4 border-t-violet-600 bg-white hover:border-violet-400 hover:shadow-md"
    : locked
      ? "border-slate-200/90 bg-slate-50/60"
      : "border-slate-200 bg-white hover:border-indigo-400 hover:shadow-md";

  return (
    <article
      className={`relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border p-5 shadow-sm transition-all ${shell}`}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {custom ? (
              <span className="rounded-md border border-violet-200 bg-violet-100 px-2 py-0.5 text-xs font-extrabold text-violet-800">
                CUSTOM
              </span>
            ) : (
              <span className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-extrabold text-indigo-700">
                SYSTEM
              </span>
            )}
            {passage.difficulty && (
              <span
                className={`rounded-md border px-2 py-0.5 text-xs font-extrabold ${diffBadge}`}
              >
                {passage.difficulty}
              </span>
            )}
          </div>

          {custom ? (
            <button
              type="button"
              onClick={onDelete}
              disabled={disabled}
              aria-label={`Delete ${passage.title}`}
              title="Delete passage"
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting ? (
                <span className="block h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-500 border-t-transparent" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
            </button>
          ) : locked ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
              <LockKeyhole className="h-3 w-3" /> Login Required
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-3 w-3" />
              {passage.guestAccess ? "Free Guest Access" : "Member Unlocked"}
            </span>
          )}
        </div>

        <div>
          <h3 className="line-clamp-1 text-base font-extrabold text-slate-900">
            {passage.title}
          </h3>
          <p className="mt-0.5 font-mono text-xs text-slate-400">
            ID: ...{shortId(passage)} • {custom ? "CUSTOM" : "SYSTEM"}
            {custom && added ? ` • Added ${added}` : ""}
            {passage.language ? ` • ${formatLanguage(passage.language)}` : ""}
          </p>
        </div>

        <div
          className={`relative line-clamp-3 rounded-xl border p-3 text-xs leading-relaxed ${
            custom
              ? "border-violet-100 bg-violet-50/40 text-slate-700"
              : "border-slate-100 bg-slate-50 text-slate-600"
          } ${locked ? "select-none" : ""}`}
        >
          <span className={locked ? "opacity-70 blur-[2.5px]" : ""}>
            {passage.text}
          </span>
          {locked && (
            <div className="absolute inset-0 flex items-center justify-center bg-white/40 backdrop-blur-[1px]">
              <span className="flex items-center gap-1.5 rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
                <LockKeyhole className="h-3 w-3 text-amber-400" />
                Locked — login required
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 pt-2">
        <div className="flex items-center justify-between text-xs font-semibold tabular-nums text-slate-500">
          <span>{words} Words</span>
          <span>•</span>
          <span>{keystrokes} Keystrokes</span>
          <span>•</span>
          <span>{minutes} Mins</span>
        </div>

        <button
          type="button"
          onClick={onStart}
          disabled={disabled}
          className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white shadow-sm transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
            locked
              ? "bg-slate-900 hover:bg-slate-800"
              : custom
                ? "bg-violet-600 hover:bg-violet-700"
                : "bg-indigo-600 hover:bg-indigo-700"
          }`}
        >
          {locked ? (
            <>
              <LockKeyhole className="h-3.5 w-3.5 text-amber-400" />
              <span>Unlock with Candidate Login</span>
            </>
          ) : (
            <>
              <span>{starting ? "Starting..." : "Start Typing Test"}</span>
              {starting ? (
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
            </>
          )}
        </button>
      </div>
    </article>
  );
}
