import crypto from "node:crypto";
import TypingExam from "../models/TypingExam.js";
import TypingPassage from "../models/TypingPassage.js";
import TypingAttempt from "../models/TypingAttempt.js";
import TypingResult from "../models/TypingResult.js";
import {
  calculateCoreResultByType,
  calculateExamResult,
  getPolicy,
} from "../engines/examCalculation.engine.js";
import { fail, ok } from "../utils/http.js";

const userId = (req) => req.user.id;

function serializeTypingResult(document) {
  if (!document) return document;
  const stored =
    typeof document.toObject === "function" ? document.toObject() : document;
  const {
    coreResult,
    officialResult,
    _id,
    __v,
    createdAt,
    updatedAt,
    ...metadata
  } = stored;

  return {
    ...metadata,
    ...coreResult,
    ...officialResult,
    _id,
    createdAt,
    updatedAt,
  };
}

export async function listActiveExams(_req, res) {
  return ok(
    res,
    await TypingExam.find({ status: "ACTIVE" })
      .select("-__v")
      .sort({ name: 1 }),
  );
}
export async function listActivePassages(req, res) {
  const query = { status: "ACTIVE" };
  if (req.validatedQuery.examId) query.examId = req.validatedQuery.examId;
  return ok(
    res,
    await TypingPassage.find(query).select("-__v").sort({ createdAt: -1 }),
  );
}
export async function startAttempt(req, res) {
  const { examId, passageId } = req.validatedBody;
  const exam = await TypingExam.findOne({
    _id: examId,
    status: "ACTIVE",
  });
  if (!exam) return fail(res, 404, "Active exam not found");
  const passage = await TypingPassage.findOne({
    _id: passageId,
    examId: exam._id,
    status: "ACTIVE",
  });
  if (!passage) return fail(res, 404, "Active passage not found for this exam");
  const policy = getPolicy(exam.engineId);
  const startedAt = new Date();
  const attempt = await TypingAttempt.create({
    userId: userId(req),
    examId: exam._id,
    passageId: passage._id,
    engineId: exam.engineId,
    originalText: passage.text,
    startedAt,
  });
  return ok(
    res,
    {
      attemptId: attempt.id,
      examId: exam.id,
      passageId: passage.id,
      engineId: attempt.engineId,
      durationSeconds: policy.durationSeconds,
      startedAt,
      passage: {
        title: passage.title,
        language: passage.language,
        text: passage.text,
      },
    },
    201,
  );
}
export async function submitAttempt(req, res) {
  const { typedText, submissionId } = req.validatedBody;
  const attempt = await TypingAttempt.findOne({
    _id: req.validatedParams.attemptId,
    userId: userId(req),
  });
  if (!attempt) return fail(res, 404, "Attempt not found");
  let recoveringSubmittedAttempt = false;
  if (attempt.status === "SUBMITTED") {
    const result = await TypingResult.findOne({ attemptId: attempt._id });
    if (result) {
      return ok(res, {
        result: serializeTypingResult(result),
        idempotent: true,
      });
    }
    recoveringSubmittedAttempt = true;
  }
  if (attempt.status !== "STARTED" && !recoveringSubmittedAttempt) {
    return fail(res, 409, "This attempt can no longer be submitted.");
  }
  const exam = await TypingExam.findById(attempt.examId);
  if (!exam) return fail(res, 404, "Exam not found");
  const policy = getPolicy(attempt.engineId);
  const now =
    recoveringSubmittedAttempt && attempt.submittedAt
      ? attempt.submittedAt
      : new Date();
  const elapsed = Math.max(
    0.001,
    Math.min((now - attempt.startedAt) / 1000, policy.durationSeconds),
  );
  const finalTypedText = recoveringSubmittedAttempt
    ? attempt.typedText
    : typedText;
  const core = calculateCoreResultByType({
    examType: policy.examType,
    language: policy.language,
    expectedText: attempt.originalText,
    typedText: finalTypedText,
    elapsedSeconds: elapsed,
    options: policy.counting,
  });
  const official = calculateExamResult({
    engineId: attempt.engineId,
    coreResult: core,
    elapsedSeconds: elapsed,
  });
  if (!recoveringSubmittedAttempt) {
    attempt.typedText = finalTypedText;
    attempt.submittedAt = now;
    attempt.status = "SUBMITTED";
    attempt.submissionId = submissionId;
    attempt.submittedTextHash = crypto
      .createHash("sha256")
      .update(finalTypedText)
      .digest("hex");
    await attempt.save();
  }
  const result = await TypingResult.create({
    userId: userId(req),
    attemptId: attempt._id,
    examId: attempt.examId,
    passageId: attempt.passageId,
    engineId: attempt.engineId,
    examType: policy.examType,
    language: policy.language,
    elapsedSeconds: elapsed,
    coreResult: core,
    officialResult: official,
    officialCalculationAvailable:
      official.officialCalculationAvailable ?? false,
    officialCalculationReason:
      official.officialCalculationReason ??
      "Official marks calculation formula is not verified.",
    marksObtained: official.marksObtained ?? official.marks ?? null,
    maximumMarks: official.maximumMarks ?? null,
    percentage: official.percentage ?? null,
    passed:
      official.passed ??
      (official.status === "PASS"
        ? true
        : official.status === "FAIL"
          ? false
          : null),
  });
  return ok(res, serializeTypingResult(result), 201);
}
export async function getResult(req, res) {
  const result = await TypingResult.findOne({
    attemptId: req.validatedParams.attemptId,
    userId: userId(req),
  });
  if (!result) return fail(res, 404, "Result not found");
  return ok(res, serializeTypingResult(result));
}
export async function getAttempt(req, res) {
  const attempt = await TypingAttempt.findOne({
    _id: req.validatedParams.attemptId,
    userId: userId(req),
  }).select("-originalText");
  if (!attempt) return fail(res, 404, "Attempt not found");
  return ok(res, attempt);
}
