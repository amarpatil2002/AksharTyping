import { z } from "zod";
import { validatePassage } from "../utils/passageValidator";

const LANGUAGE_ALIASES: Record<string, string> = {
  en: "english",
  as: "assamese",
  bn: "bengali",
  brx: "bodo",
  doi: "dogri",
  gu: "gujarati",
  hi: "hindi",
  kn: "kannada",
  ks: "kashmiri",
  kok: "konkani",
  mai: "maithili",
  ml: "malayalam",
  mni: "manipuri",
  mr: "marathi",
  ne: "nepali",
  or: "odia",
  pa: "punjabi",
  sa: "sanskrit",
  sat: "santali",
  sd: "sindhi",
  ta: "tamil",
  te: "telugu",
  ur: "urdu",
};

const normalizeLanguage = (language: string) => {
  const key = language.trim().toLowerCase();
  return LANGUAGE_ALIASES[key] ?? key;
};

// Textarea safety cap only. The real limits come from getPassageLimits, so a
// paste that is too long shows an error instead of being cut silently.
export const INPUT_HARD_CAP = 20000;

// Extra room over the exam passage size. Use the same numbers on the server.
export const EXTRA_WORDS = 100;
export const EXTRA_CHARS = 1000;

/**
 * One place that decides the allowed passage window.
 * Example: a 400-word exam (5 keystrokes per word = 2000 characters)
 * allows up to 500 words and 3000 characters.
 */
export function getPassageLimits(
  targetWords: number,
  charactersPerWord: number,
) {
  const target = Number.isFinite(targetWords)
    ? Math.max(1, Math.floor(targetWords))
    : 200;
  const cpw = Math.max(1, charactersPerWord || 5);

  // At least half the exam length (never below 20 words).
  const minWords = Math.max(20, Math.round(target * 0.5));
  const maxWords = target + EXTRA_WORDS;
  const maxChars = target * cpw + EXTRA_CHARS;

  return { target, minWords, maxWords, maxChars };
}

const LANGUAGE_ERROR_CODES = new Set([
  "UNSUPPORTED_LANGUAGE",
  "UNSUPPORTED_SCRIPT",
  "CONTROL_CHARS",
  "BROKEN_ENCODING",
  "NO_LETTERS",
  "LEGACY_FONT_TEXT",
  "LANGUAGE_MISMATCH",
  "STRAY_CHARACTERS",
]);

export const createCustomPassageSchema = (
  targetWords: number,
  charactersPerWord: number,
  language: string,
) => {
  const { minWords, maxWords, maxChars } = getPassageLimits(
    targetWords,
    charactersPerWord,
  );
  const normalizedLanguage = normalizeLanguage(language);

  return z
    .object({
      title: z
        .string()
        .trim()
        .min(3, "Passage title must contain at least 3 characters.")
        .max(120, "Passage title cannot exceed 120 characters."),

      text: z
        .string()
        .trim()
        .min(1, "Please enter passage text.")
        .superRefine((value, ctx) => {
          const text = value.normalize("NFC");
          const words = text.split(/\s+/).filter(Boolean).length;

          if (text.length > maxChars) {
            ctx.addIssue({
              code: "custom",
              message: `Passage cannot exceed ${maxChars.toLocaleString()} characters. Current: ${text.length.toLocaleString()}.`,
            });
          }

          if (words < minWords) {
            ctx.addIssue({
              code: "custom",
              message: `Passage must contain at least ${minWords} words. Current: ${words}.`,
            });
          }

          if (words > maxWords) {
            ctx.addIssue({
              code: "custom",
              message: `Passage cannot exceed ${maxWords} words. Current: ${words}.`,
            });
          }

          const result = validatePassage(
            { title: "Valid passage title", text, difficulty: "MEDIUM" },
            { language: normalizedLanguage },
          );

          for (const error of result.errors) {
            if (LANGUAGE_ERROR_CODES.has(error.code)) {
              ctx.addIssue({ code: "custom", message: error.message });
            }
          }
        }),

      difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
    })
    .strict();
};

export type CustomPassageFormData = z.infer<
  ReturnType<typeof createCustomPassageSchema>
>;
