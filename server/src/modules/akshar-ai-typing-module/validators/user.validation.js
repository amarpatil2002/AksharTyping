import { z } from "zod";

const objectId = z
  .string()
  .regex(/^[\da-f]{24}$/i, "Must be a valid resource ID");

const startAttemptBody = z
  .object({
    examId: objectId,
    passageId: objectId,
    categoryGroup: z.enum(["OPEN", "RESERVED"]).optional(),
  })
  .strict();

const typingEvent = z
  .object({
    sequence: z.number().int().positive(),
    elapsedMs: z.number().finite().nonnegative(),
  })
  .strict();

const submitAttemptBody = z
  .object({
    typedText: z.string().min(1).max(30000),
    submissionId: z.string().trim().min(1).max(200),
    typingEvents: z.array(typingEvent).max(30000).optional(),
  })
  .strict()
  .superRefine(({ typingEvents = [] }, ctx) => {
    let previousElapsedMs = -1;

    typingEvents.forEach((event, index) => {
      if (event.sequence !== index + 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["typingEvents", index, "sequence"],
          message: "Typing event sequence must be continuous and start at 1.",
        });
      }

      if (event.elapsedMs < previousElapsedMs) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["typingEvents", index, "elapsedMs"],
          message: "Typing event timestamps must be non-decreasing.",
        });
      }

      previousElapsedMs = event.elapsedMs;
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

export {
  startAttemptBody,
  submitAttemptBody,
  attemptIdParams,
  passageListQuery,
};
