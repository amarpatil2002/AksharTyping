import { z } from "zod";

const objectId = z.string().regex(/^[\da-f]{24}$/i, "Must be a valid resource ID");

const startAttemptBody = z.object({
  examId: objectId,
  passageId: objectId,
}).strict();

const submitAttemptBody = z.object({
  typedText: z.string().max(30000),
  submissionId: z.string().trim().min(1).max(200),
}).strict();

const attemptIdParams = z.object({ attemptId: objectId }).strict();

const passageListQuery = z.object({ examId: objectId.optional() }).strict();

export {
  startAttemptBody,
  submitAttemptBody,
  attemptIdParams,
  passageListQuery,
};
