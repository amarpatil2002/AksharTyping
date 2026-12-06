import { z } from "zod";

const objectId = z
  .string()
  .regex(/^[\da-f]{24}$/i, "Must be a valid resource ID");

const startAttemptBody = z
  .object({
    examId: objectId,
    passageId: objectId,
  })
  .strict();

const performanceSnapshot = z
  .object({
    elapsedSeconds: z.number().finite().positive(),
    typedText: z.string().max(30000),
  })
  .strict();

const submitAttemptBody = z
  .object({
    typedText: z.string().min(1).max(30000),
    submissionId: z.string().trim().min(1).max(200),
    performanceTimeline: z.array(performanceSnapshot).max(1000).optional(),
  })
  .strict()
  .superRefine(({ performanceTimeline = [] }, ctx) => {
    let previousElapsedSeconds = 0;

    performanceTimeline.forEach((snapshot, index) => {
      if (snapshot.elapsedSeconds <= previousElapsedSeconds) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["performanceTimeline", index, "elapsedSeconds"],
          message: "Snapshot times must be positive and strictly increasing.",
        });
      }

      previousElapsedSeconds = snapshot.elapsedSeconds;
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

export {
  startAttemptBody,
  submitAttemptBody,
  attemptIdParams,
  passageListQuery,
  resultDetailsQuery,
};
