import { z } from "zod";
import { KEYBOARD_LAYOUT_CODES } from "../config/constants.js";

const objectId = z
  .string()
  .regex(/^[\da-f]{24}$/i, "Must be a valid resource ID");

const startAttemptBody = z
  .object({
    examId: objectId,
    passageId: objectId,
    keyboardLayout: z.enum(KEYBOARD_LAYOUT_CODES).optional(),
    calculationInputs: z
      .record(
        z.string().regex(/^[A-Za-z]\w{0,49}$/),
        z.union([z.string().max(200), z.number().finite(), z.boolean()]),
      )
      .optional(),
  })
  .strict();

const performanceSnapshot = z
  .object({
    elapsedSeconds: z.number().finite().positive().optional(),
    elapsedMs: z.number().finite().positive().optional(),
    typedText: z.string().max(30000),
  })
  .strict()
  .refine(
    (snapshot) =>
      snapshot.elapsedSeconds !== undefined || snapshot.elapsedMs !== undefined,
    "A performance snapshot must include elapsedSeconds or elapsedMs.",
  );

const inputEvent = z
  .object({
    sequence: z.number().int().positive(),
    elapsedMs: z.number().finite().nonnegative(),
    inputType: z.string().min(1).max(100),
    start: z.number().int().nonnegative(),
    end: z.number().int().nonnegative(),
    insertedText: z.string().max(30000),
    deletedText: z.string().max(30000),
    selectionStartAfter: z.number().int().nonnegative(),
    selectionEndAfter: z.number().int().nonnegative(),
    inputSource: z.string().max(100).optional(),
  })
  .strict();

const submitAttemptBody = z
  .object({
    typedText: z.string().min(1).max(30000),
    submissionId: z.string().trim().min(1).max(200),
    performanceTimeline: z.array(performanceSnapshot).max(1000).optional(),
    inputEvents: z.array(inputEvent).max(50000).optional(),
  })
  .strict()
  .superRefine(({ performanceTimeline = [] }, ctx) => {
    let previousElapsedSeconds = 0;

    performanceTimeline.forEach((snapshot, index) => {
      const elapsedSeconds =
        snapshot.elapsedSeconds ?? snapshot.elapsedMs / 1000;

      if (elapsedSeconds <= previousElapsedSeconds) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["performanceTimeline", index],
          message: "Snapshot times must be positive and strictly increasing.",
        });
      }

      previousElapsedSeconds = elapsedSeconds;
    });
  });

const attemptIdParams = z
  .object({
    attemptId: objectId,
  })
  .strict();

const passageListQuery = z
  .object({
    examId: objectId.optional(),
  })
  .strict();

const resultDetailsQuery = z
  .object({
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    type: z.enum(["incorrect", "missing", "extra"]).default("missing"),
  })
  .strict();

/**
 * =========================================================
 * CUSTOM PASSAGE (user-created)
 * Language, script, keyboard etc. come from the exam,
 * so the user only sends examId, title, text, difficulty.
 * Script / language matching is checked in the controller
 * with validatePassage(), because it needs the exam.
 * =========================================================
 */
const CUSTOM_PASSAGE_DIFFICULTIES = ["EASY", "MEDIUM", "HARD"];

const createCustomPassageBody = z
  .object({
    examId: objectId,
    title: z.string().trim().min(3, "Title is too short").max(120),
    text: z.string().min(1, "Text is required").max(20000),
    difficulty: z.enum(CUSTOM_PASSAGE_DIFFICULTIES),
  })
  .strict();

const customPassageIdParams = z
  .object({
    passageId: objectId,
  })
  .strict();

const customPassageListQuery = z
  .object({
    examId: objectId.optional(),
    difficulty: z.enum(CUSTOM_PASSAGE_DIFFICULTIES).optional(),
    page: z.coerce.number().int().min(1).max(100000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export {
  startAttemptBody,
  submitAttemptBody,
  attemptIdParams,
  passageListQuery,
  resultDetailsQuery,
  createCustomPassageBody,
  customPassageIdParams,
  customPassageListQuery,
};
