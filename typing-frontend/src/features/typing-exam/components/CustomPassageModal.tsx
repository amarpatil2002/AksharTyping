import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  FilePlus2,
  FileUp,
  Loader2,
  Sparkles,
  Wand2,
  X,
} from "lucide-react";

import { handleFormError, notify } from "../../../utils/notify";
import { typingExamApi } from "../services/typingExamApi";
import type {
  PassageDifficulty,
  TypingPassage,
} from "../types/typingExam.types";
import { validatePassage } from "../utils/passageValidator";
import { cleanPassageText, importPassageFile } from "../utils/passageImport";
import {
  createCustomPassageSchema,
  getPassageLimits,
  INPUT_HARD_CAP,
} from "../validations/typingExam.schema";

const DIFFICULTIES: PassageDifficulty[] = ["EASY", "MEDIUM", "HARD"];

const DIFFICULTY_ACTIVE: Record<PassageDifficulty, string> = {
  EASY: "text-emerald-700",
  MEDIUM: "text-amber-800",
  HARD: "text-rose-700",
};

const SAMPLES: Record<string, { title: string; text: string }> = {
  english: {
    title: "Judicial Registry & Administrative Correspondence Drill",
    text: "Efficient judicial administration relies heavily on accurate record keeping, timely issuance of court notices, and error-free transcription of official orders. Clerks posted in the High Court registry must verify case citations, party particulars, and statutory dates before uploading documents to the digital portal. Consistent daily practice builds steady keystroke rhythm and minimizes spelling or punctuation penalties during the final skill examination.",
  },
  marathi: {
    title: "विशेष सराव उतारा — उच्च न्यायालय व मंत्रालय प्रशासन",
    text: "महाराष्ट्र राज्याच्या प्रशासकीय कामकाजामध्ये अचूक टंकलेखन आणि माहिती संकलनाला अनन्यसाधारण महत्त्व आहे. शासकीय कार्यालयातील लिपिक-टंकलेखक कर्मचाऱ्यांनी दैनंदिन पत्रव्यवहार, शासन निर्णय आणि न्यायालयीन अभिलेखांची नोंद करताना काना, मात्रा, वेलांटी आणि अनुस्वार यांची विशेष काळजी घेणे आवश्यक असते. नियमित सरावामुळे उमेदवारांचा वेग आणि अचूकता दोन्ही सुधारतात.",
  },
};

// Script / encoding problems that are worth showing while the user types.
const LIVE_TEXT_ERRORS = new Set([
  "LANGUAGE_MISMATCH",
  "STRAY_CHARACTERS",
  "LEGACY_FONT_TEXT",
  "CONTROL_CHARS",
  "BROKEN_ENCODING",
  "NO_LETTERS",
  "WORD_TOO_LONG",
  "TOO_LONG",
  "TOO_REPETITIVE",
  "UNSUPPORTED_LANGUAGE",
  "UNSUPPORTED_SCRIPT",
]);

type FieldKey = "title" | "text" | "difficulty";
type FieldErrors = Partial<Record<FieldKey, string>>;

// First message per field, same idea as getZodFieldErrors in login.
function zodToFieldErrors(
  issues: { path: PropertyKey[]; message: string }[],
): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "text") as FieldKey;
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

interface CustomPassageModalProps {
  open: boolean;
  examId: string;
  examName: string;
  language: string;
  scriptLabel: string;
  normalization: string;
  targetWords: number;
  targetSpeed: number;
  charactersPerWord: number;
  onClose: () => void;
  onCreated: (passage: TypingPassage, startNow: boolean) => void;
}

export function CustomPassageModal({
  open,
  examId,
  examName,
  language,
  scriptLabel,
  normalization,
  targetWords,
  targetSpeed,
  charactersPerWord,
  onClose,
  onCreated,
}: CustomPassageModalProps) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [difficulty, setDifficulty] = useState<PassageDifficulty>("MEDIUM");
  const [saving, setSaving] = useState<"save" | "start" | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const titleRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);

  const sample = SAMPLES[language.toLowerCase()];

  // Reset form whenever the modal opens.
  useEffect(() => {
    if (!open) return;

    setTitle("");
    setText("");
    setDifficulty("MEDIUM");
    setSaving(null);
    setImporting(false);
    setFieldErrors({});

    const id = window.setTimeout(() => titleRef.current?.focus(), 50);

    return () => window.clearTimeout(id);
  }, [open]);

  // Escape closes the modal when it is not saving.
  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) {
        onClose();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  // Word / character window comes from the exam target and keystrokes per word.
  const limits = useMemo(
    () => getPassageLimits(targetWords, charactersPerWord),
    [targetWords, charactersPerWord],
  );

  // Script, encoding and text quality checks.
  const passageValidation = useMemo(
    () => validatePassage({ title, text, difficulty }, { language }),
    [title, text, difficulty, language],
  );

  const schema = useMemo(
    () => createCustomPassageSchema(targetWords, charactersPerWord, language),
    [targetWords, charactersPerWord, language],
  );

  const metrics = useMemo(() => {
    const clean = text.normalize("NFC").trim();
    const words = clean ? clean.split(/\s+/).filter(Boolean).length : 0;

    return {
      words,
      chars: clean.length,
      keystrokes: words * charactersPerWord,
      minutes:
        words > 0 && targetSpeed > 0 ? (words / targetSpeed).toFixed(1) : "0.0",
      pct:
        targetWords > 0
          ? Math.min(100, Math.round((words / targetWords) * 100))
          : 0,
    };
  }, [text, charactersPerWord, targetSpeed, targetWords]);

  if (!open) return null;

  // Live hint while typing (script / encoding problems only). Never blocks by itself.
  const liveTextError =
    text.length > 0
      ? passageValidation.errors.find(
          (error) => error.field === "text" && LIVE_TEXT_ERRORS.has(error.code),
        )?.message
      : undefined;

  const titleError = fieldErrors.title;
  const textError = fieldErrors.text || liveTextError;
  const difficultyError = fieldErrors.difficulty;

  const hasFieldErrors = Boolean(
    fieldErrors.title || fieldErrors.text || fieldErrors.difficulty,
  );

  const clearField = (key: FieldKey) =>
    setFieldErrors((current) =>
      current[key] ? { ...current, [key]: "" } : current,
    );

  const benchmark =
    metrics.words === 0
      ? {
          label: `0 / ${targetWords} words — Paste or type text to benchmark against exam target`,
          bar: "bg-violet-600",
        }
      : metrics.words < targetWords * 0.7
        ? {
            label: `${metrics.words} / ${targetWords} words — Short warmup length`,
            bar: "bg-amber-500",
          }
        : {
            label: `${metrics.words} / ${targetWords} words — Optimal exam-standard length`,
            bar: "bg-emerald-500",
          };

  const save = async (startNow: boolean) => {
    if (saving) return;

    setFieldErrors({});

    // 1) CLIENT validation: inline only, no request is sent.
    const parsed = schema.safeParse({ title, text, difficulty });
    const errors: FieldErrors = parsed.success
      ? {}
      : zodToFieldErrors(parsed.error.issues);

    for (const error of passageValidation.errors) {
      const key: FieldKey = error.field === "title" ? "title" : "text";
      if (!errors[key]) errors[key] = error.message;
    }

    if (
      Object.keys(errors).length > 0 ||
      !parsed.success ||
      !passageValidation.cleaned
    ) {
      setFieldErrors(errors);
      return;
    }

    // 2) SERVER validation
    setSaving(startNow ? "start" : "save");

    try {
      const created = await typingExamApi.createCustomPassage({
        examId,
        title: parsed.data.title,
        text: passageValidation.cleaned.text,
        difficulty: parsed.data.difficulty,
      });

      notify.success("Custom passage created successfully.");
      onCreated(created, startNow);
    } catch (failure) {
      // { errors: [{ field: "title", message }] } -> inline under the field.
      // Anything else (server / network / unknown field) -> toast.
      handleFormError(failure, {
        fields: ["title", "text", "difficulty"],
        setFieldErrors: (errors) => setFieldErrors(errors as FieldErrors),
      });

      setSaving(null);
    }
  };

  const fillSample = () => {
    if (!sample) return;

    setTitle(sample.title);
    setText(sample.text);
    setFieldErrors({});
  };

  const cleanSpaces = () => {
    setText((value) => cleanPassageText(value));
    clearField("text");
  };

  // Paste: clean the pasted text straight away and insert it at the caret.
  const handlePaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = event.clipboardData.getData("text");
    if (!pasted) return;
    event.preventDefault();

    const el = event.currentTarget;
    const from = el.selectionStart ?? text.length;
    const to = el.selectionEnd ?? from;
    const before = text.slice(0, from);
    const after = text.slice(to);

    const next = cleanPassageText(before + " " + pasted + " " + after).slice(
      0,
      INPUT_HARD_CAP,
    );
    const caret = Math.min(
      next.length,
      cleanPassageText(before + " " + pasted).length,
    );

    setText(next);
    clearField("text");
    requestAnimationFrame(() => {
      textRef.current?.setSelectionRange(caret, caret);
    });
  };

  // Import a .txt or .pdf file. The text is cleaned and replaces the box.
  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // lets the same file be chosen again
    if (!file || importing) return;

    setImporting(true);
    try {
      const imported = await importPassageFile(file);
      setText(imported.text.slice(0, INPUT_HARD_CAP));
      if (!title.trim()) setTitle(imported.name.slice(0, 120));
      setFieldErrors({});
      notify.success("File imported and cleaned.");
    } catch (failure) {
      notify.error(
        failure instanceof Error ? failure.message : "Import failed.",
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    // The overlay scrolls; the inner wrapper centres the dialog and lets it
    // grow from the top on short screens, so the header is never clipped.
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/65 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div
        className="flex min-h-full items-center justify-center p-3 sm:p-6"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !saving) {
            onClose();
          }
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-passage-title"
          className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex shrink-0 items-start justify-between gap-4 bg-slate-900 px-5 py-4 text-white">
            <div className="flex min-w-0 items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600">
                <FilePlus2 className="h-5 w-5" />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h2
                    id="custom-passage-title"
                    className="text-base font-extrabold leading-tight sm:text-lg"
                  >
                    Add Custom Practice Passage
                  </h2>

                  <span className="shrink-0 rounded border border-violet-400/30 bg-violet-500/20 px-2 py-0.5 font-mono text-xs font-bold leading-none text-violet-300">
                    source: "USER"
                  </span>
                </div>

                <p className="mt-1 text-xs leading-snug text-slate-400">
                  <span className="break-words">{examName}</span>
                  <span className="mx-1.5">•</span>
                  <span>{language.toUpperCase()}</span>
                  <span className="mx-1.5">•</span>
                  <span className="whitespace-nowrap">
                    Target: {targetWords} words
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={saving !== null}
              aria-label="Close custom passage form"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
            {/* Title + difficulty */}
            <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-12">
              <div className="space-y-1.5 sm:col-span-7">
                <label
                  htmlFor="custom-title"
                  className="block text-xs font-extrabold leading-5 text-slate-700"
                >
                  Passage Title <span className="text-rose-500">*</span>
                </label>

                <input
                  ref={titleRef}
                  id="custom-title"
                  type="text"
                  value={title}
                  maxLength={120}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    clearField("title");
                  }}
                  aria-invalid={Boolean(titleError)}
                  placeholder="e.g., High Court Appellate Registry Note - Practice Set"
                  className={`h-11 w-full rounded-xl border bg-slate-50 px-3.5 text-xs font-semibold text-slate-900 transition focus:bg-white focus:outline-none focus:ring-2 sm:text-sm ${
                    titleError
                      ? "border-rose-400 focus:ring-rose-300"
                      : "border-slate-200 focus:ring-violet-500"
                  }`}
                />

                {titleError && <FieldError message={titleError} />}
              </div>

              <div className="space-y-1.5 sm:col-span-5">
                <span className="block text-xs font-extrabold leading-5 text-slate-700">
                  Difficulty Tag
                </span>

                <div
                  className={`grid h-11 grid-cols-3 items-stretch gap-1 rounded-xl border bg-slate-100 p-1 ${
                    difficultyError ? "border-rose-400" : "border-slate-200"
                  }`}
                >
                  {DIFFICULTIES.map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => {
                        setDifficulty(level);
                        clearField("difficulty");
                      }}
                      aria-pressed={difficulty === level}
                      className={`flex items-center justify-center rounded-lg text-xs transition ${
                        difficulty === level
                          ? `bg-white font-extrabold shadow-sm ${DIFFICULTY_ACTIVE[level]}`
                          : "font-bold text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>

                {difficultyError && <FieldError message={difficultyError} />}
              </div>
            </div>

            {/* Passage text */}
            <div className="space-y-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <label
                  htmlFor="custom-text"
                  className="text-xs font-extrabold leading-5 text-slate-700"
                >
                  Passage Text{" "}
                  <span className="font-mono font-bold text-indigo-700">
                    ({scriptLabel} • {normalization})
                  </span>{" "}
                  <span className="text-rose-500">*</span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  {sample && (
                    <button
                      type="button"
                      onClick={fillSample}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100"
                    >
                      <Sparkles className="h-3 w-3 shrink-0" />
                      <span>
                        Insert Sample{" "}
                        {language.toLowerCase() === "marathi"
                          ? "Marathi"
                          : "English"}{" "}
                        Passage
                      </span>
                    </button>
                  )}

                  <input
                    ref={fileRef}
                    type="file"
                    accept=".txt,.pdf,text/plain,application/pdf"
                    onChange={(event) => void handleFile(event)}
                    className="hidden"
                    aria-label="Import passage from a .txt or .pdf file"
                  />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={importing || saving !== null}
                    title="Import text from a .txt or .pdf file (max 5 MB)"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-violet-50 px-2.5 text-xs font-bold text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {importing ? (
                      <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
                    ) : (
                      <FileUp className="h-3 w-3 shrink-0" />
                    )}
                    <span>
                      {importing ? "Reading file..." : "Import .txt / .pdf"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={cleanSpaces}
                    title="Remove extra spaces, tabs and line breaks"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
                  >
                    <Wand2 className="h-3 w-3 shrink-0" />
                    <span>Clean Spaces &amp; Line Breaks</span>
                  </button>
                </div>
              </div>

              <textarea
                id="custom-text"
                ref={textRef}
                rows={6}
                value={text}
                onPaste={handlePaste}
                maxLength={INPUT_HARD_CAP}
                onChange={(event) => {
                  setText(event.target.value);
                  clearField("text");
                }}
                aria-invalid={Boolean(textError)}
                spellCheck={false}
                placeholder="Paste or type your custom practice passage here..."
                className={`block w-full resize-y rounded-xl border bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-900 transition focus:bg-white focus:outline-none focus:ring-2 sm:text-sm ${
                  textError
                    ? "border-rose-400 focus:ring-rose-300"
                    : "border-slate-200 focus:border-violet-500 focus:ring-violet-500/20"
                }`}
              />

              <div className="flex flex-col gap-1">
                {textError && <FieldError message={textError} />}

                <p className="text-xs font-semibold text-slate-500">
                  Allowed: {limits.minWords}–{limits.maxWords} words · up to{" "}
                  {limits.maxChars.toLocaleString()} characters
                </p>
              </div>
            </div>

            {/* Live telemetry */}
            <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-slate-50 p-4 tabular-nums">
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <Stat label="Word Count" value={String(metrics.words)} />

                <Stat label="Characters" value={String(metrics.chars)} />

                <Stat
                  label={`Est. Keystrokes (${charactersPerWord}k/w)`}
                  value={metrics.keystrokes.toLocaleString()}
                  tone="text-indigo-700"
                />

                <Stat
                  label="Est. Time @ Target"
                  value={`${metrics.minutes} mins`}
                  tone="text-emerald-700"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-3 text-xs">
                  <span className="min-w-0 font-bold leading-snug text-slate-700">
                    {benchmark.label}
                  </span>

                  <span className="shrink-0 font-mono font-bold text-violet-700">
                    {metrics.pct}%
                  </span>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${benchmark.bar}`}
                    style={{ width: `${metrics.pct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Warnings (only when there is nothing blocking) */}
            {!hasFieldErrors &&
              !liveTextError &&
              passageValidation.warnings.length > 0 && (
                <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                  {passageValidation.warnings.map((warning) => (
                    <p key={warning.code}>{warning.message}</p>
                  ))}
                </div>
              )}
          </div>

          {/* Footer */}
          <div className="flex shrink-0 flex-col-reverse gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving !== null}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 sm:w-auto"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => void save(false)}
              disabled={saving !== null}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-slate-900 px-4 text-xs font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {saving === "save" ? "Saving..." : "Save Custom Passage"}
            </button>

            <button
              type="button"
              onClick={() => void save(true)}
              disabled={saving !== null}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-violet-600 px-5 text-xs font-extrabold text-white shadow-md shadow-violet-500/20 transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              <span>
                {saving === "start" ? "Saving..." : "Save & Start Test"}
              </span>

              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function FieldError({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-1.5 text-xs font-semibold leading-snug text-rose-600"
    >
      <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>{message}</span>
    </p>
  );
}

function Stat({
  label,
  value,
  tone = "text-slate-900",
}: {
  label: string;
  value: string;
  tone?: string;
}) {
  return (
    <div className="flex h-full flex-col justify-between gap-1 rounded-xl border border-slate-200/80 bg-white p-2.5">
      <span className="block text-xs font-bold uppercase leading-tight text-slate-400">
        {label}
      </span>

      <strong className={`text-base font-extrabold leading-none ${tone}`}>
        {value}
      </strong>
    </div>
  );
}
