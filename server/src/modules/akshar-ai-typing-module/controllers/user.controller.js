import crypto from "node:crypto";

import TypingExam from "../models/TypingExam.js";
import TypingPassage from "../models/TypingPassage.js";
import TypingAttempt from "../models/TypingAttempt.js";
import TypingResult from "../models/TypingResult.js";

import {
  calculateCoreResultByType,
  calculateExamResult,
} from "../engines/examCalculation.engine.js";

import { fail, ok } from "../utils/http.js";

function userId(req) {
  return req.user?.id || req.user?._id || req.user?.userId;
}

/**
 * Keep the stored result structure intact.
 *
 * Do NOT flatten coreResult + officialResult because:
 *
 * WORD:
 *   accuracy
 *
 * CHARACTER:
 *   accuracy
 *
 * HYBRID:
 *   word.accuracy
 *   character.accuracy
 *

/**
 * =========================================================
 * ACTIVE EXAMS
 * =========================================================
 */
export async function listActiveExams(_req, res) {
  const exams = await TypingExam.find({
    status: "ACTIVE",
  })
    .select("-__v")
    .sort({ name: 1 });

  return ok(res, exams);
}

/**
 * =========================================================
 * ACTIVE PASSAGES
 * =========================================================
 */
export async function listActivePassages(req, res) {
  const query = {
    status: "ACTIVE",
  };

  if (req.validatedQuery.examId) {
    query.examId = req.validatedQuery.examId;
  }

  const passages = await TypingPassage.find(query)
    .select("-__v")
    .sort({ createdAt: -1 });

  return ok(res, passages);
}

/**
 * =========================================================
 * START ATTEMPT
 * =========================================================
 *
 * Existing flow is preserved:
 *
 *   exam
 *     ↓
 *   passage
 *     ↓
 *   engineId
 *     ↓
 *   attempt
 */
export async function startAttempt(req, res) {
  const { examId, passageId } = req.validatedBody;

  /**
   * -------------------------------------------------------
   * Find active exam
   * -------------------------------------------------------
   */
  const exam = await TypingExam.findOne({
    _id: examId,
    status: "ACTIVE",
  });

  if (!exam) {
    return fail(res, 404, "Active exam not found");
  }

  /**
   * -------------------------------------------------------
   * Validate engine configuration
   * -------------------------------------------------------
   */
  const engineId =
    typeof exam.engineId === "string" ? exam.engineId.trim() : "";

  if (!engineId) {
    return fail(res, 500, "Exam engine is not configured correctly.");
  }

  /**
   * -------------------------------------------------------
   * Validate duration
   * -------------------------------------------------------
   *
   * Duration belongs to the exam configuration.
   * It should not be retrieved from a policy in the
   * controller.
   */
  const durationSeconds = Number(exam.durationSeconds);

  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return fail(res, 500, "Exam duration is not configured correctly.");
  }

  /**
   * -------------------------------------------------------
   * Find active passage
   * -------------------------------------------------------
   */
  const passage = await TypingPassage.findOne({
    _id: passageId,
    examId: exam._id,
    status: "ACTIVE",
  });

  if (!passage) {
    return fail(res, 404, "Active passage not found for this exam");
  }

  /**
   * -------------------------------------------------------
   * Validate passage language
   * -------------------------------------------------------
   */
  if (passage.language !== exam.language) {
    return fail(res, 422, "Passage language must match exam language");
  }

  /**
   * -------------------------------------------------------
   * Create attempt
   * -------------------------------------------------------
   */
  const startedAt = new Date();

  const attempt = await TypingAttempt.create({
    userId: userId(req),

    examId: exam._id,

    passageId: passage._id,

    engineId,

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

      durationSeconds,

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

/**
 * =========================================================
 * SUBMIT ATTEMPT
 * =========================================================
 *
 * Existing flow preserved:
 *
 *   submitted text
 *        ↓
 *   core result
 *        ↓
 *   exam result
 *        ↓
 *   TypingResult
 */

function serializeTypingResult(result) {
  if (!result) {
    return null;
  }

  const data = result.toObject ? result.toObject() : result;

  return {
    attemptId: data.attemptId,

    userId: data.userId,

    examId: data.examId,

    passageId: data.passageId,

    engineId: data.engineId,

    examType: data.examType,

    language: data.language,

    elapsedSeconds: data.elapsedSeconds,

    /**
     * -------------------------------------------------------
     * CORE RESULT
     * -------------------------------------------------------
     *
     * WORD:
     *   coreResult.word
     *
     * CHARACTER:
     *   coreResult.character
     *
     * HYBRID:
     *   coreResult.hybrid
     *
     * Includes:
     * - correct
     * - incorrect
     * - missing
     * - extra
     * - accuracy
     * - WPM / CPM
     * - error details
     */
    coreResult: data.coreResult ?? null,

    /**
     * -------------------------------------------------------
     * EXAM-SPECIFIC RESULT
     * -------------------------------------------------------
     *
     * This contains the result calculated by
     * the exam-specific engine.
     */
    officialResult: data.officialResult ?? null,

    /**
     * -------------------------------------------------------
     * CONVENIENCE RESULT FIELDS
     * -------------------------------------------------------
     */
    finalScore: data.finalScore ?? null,

    marksObtained: data.marksObtained ?? null,

    maxMarks: data.maxMarks ?? null,

    qualified: data.qualified ?? null,

    createdAt: data.createdAt,

    updatedAt: data.updatedAt,
  };
}

export async function submitAttempt(req, res) {
  const { typedText, submissionId } = req.validatedBody;

  /**
   * -------------------------------------------------------
   * Find user's attempt
   * -------------------------------------------------------
   */
  const attempt = await TypingAttempt.findOne({
    _id: req.validatedParams.attemptId,
    userId: userId(req),
  });

  if (!attempt) {
    return fail(res, 404, "Attempt not found");
  }

  /**
   * -------------------------------------------------------
   * Idempotent recovery
   * -------------------------------------------------------
   */
  let recoveringSubmittedAttempt = false;

  if (attempt.status === "SUBMITTED") {
    const result = await TypingResult.findOne({
      attemptId: attempt._id,
    });

    if (result) {
      return ok(res, {
        result: serializeTypingResult(result),
        idempotent: true,
      });
    }

    /**
     * Attempt was submitted but result was not created.
     * Continue safely and create the result.
     */
    recoveringSubmittedAttempt = true;
  }

  /**
   * -------------------------------------------------------
   * Validate attempt state
   * -------------------------------------------------------
   */
  if (attempt.status !== "STARTED" && !recoveringSubmittedAttempt) {
    return fail(res, 409, "This attempt can no longer be submitted.");
  }

  /**
   * -------------------------------------------------------
   * Find exam
   * -------------------------------------------------------
   */
  const exam = await TypingExam.findById(attempt.examId);

  if (!exam) {
    return fail(res, 404, "Exam not found");
  }

  /**
   * -------------------------------------------------------
   * Validate engine ID
   * -------------------------------------------------------
   */
  const engineId =
    typeof attempt.engineId === "string" ? attempt.engineId.trim() : "";

  if (!engineId) {
    return fail(res, 500, "Attempt engine is not configured correctly.");
  }

  /**
   * -------------------------------------------------------
   * Validate exam configuration
   * -------------------------------------------------------
   */
  const durationSeconds = Number(exam.durationSeconds);

  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return fail(res, 500, "Exam duration is not configured correctly.");
  }

  if (!exam.examType) {
    return fail(res, 500, "Exam type is not configured correctly.");
  }

  if (!exam.language) {
    return fail(res, 500, "Exam language is not configured correctly.");
  }

  /**
   * -------------------------------------------------------
   * Calculate elapsed time
   * -------------------------------------------------------
   */
  const now =
    recoveringSubmittedAttempt && attempt.submittedAt
      ? attempt.submittedAt
      : new Date();

  const startedAt = new Date(attempt.startedAt);

  const elapsed = Math.max(
    0.001,
    Math.min((now.getTime() - startedAt.getTime()) / 1000, durationSeconds),
  );

  /**
   * -------------------------------------------------------
   * Determine final submitted text
   * -------------------------------------------------------
   */
  const finalTypedText = recoveringSubmittedAttempt
    ? attempt.typedText
    : typedText;

  /**
   * -------------------------------------------------------
   * Minimum typing requirement
   * -------------------------------------------------------
   *
   * User can submit when:
   *
   * 1. Exam duration is finished
   * OR
   * 2. At least 75% of the passage words
   *    have been typed.
   *
   * This checks TYPED words, not CORRECT words.
   */
  const expectedWords = String(attempt.originalText || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const typedWords = String(finalTypedText || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const minimumTypedWords = Math.ceil(expectedWords * 0.75);

  const examFinished = elapsed >= durationSeconds;

  if (!examFinished && typedWords < minimumTypedWords) {
    return fail(
      res,
      400,
      `You must type at least ${minimumTypedWords} words before submitting.`,
    );
  }

  /**
   * -------------------------------------------------------
   * CALCULATE CORE RESULT
   * -------------------------------------------------------
   *
   * Core engine is exam-agnostic.
   *
   * It calculates:
   * - correct
   * - incorrect
   * - missing
   * - extra
   * - accuracy
   * - WPM / CPM
   * - error details
   *
   * It does NOT calculate:
   * - marks
   * - pass/fail
   * - minimum speed
   * - official negative marking
   */
  const core = calculateCoreResultByType({
    engineId,

    examType: exam.examType,

    language: exam.language,

    expectedText: attempt.originalText,

    typedText: finalTypedText,

    elapsedSeconds: elapsed,
  });

  /**
   * -------------------------------------------------------
   * CALCULATE EXAM-SPECIFIC RESULT
   * -------------------------------------------------------
   *
   * The engine identified by engineId
   * decides the official/application-specific
   * calculation.
   */
  const official = calculateExamResult({
    engineId,

    coreResult: core,

    elapsedSeconds: elapsed,
  });

  /**
   * -------------------------------------------------------
   * Persist submitted state
   * -------------------------------------------------------
   */
  if (!recoveringSubmittedAttempt) {
    attempt.typedText = finalTypedText;

    attempt.submittedAt = now;

    attempt.status = "SUBMITTED";

    attempt.submissionId = submissionId;

    attempt.submittedTextHash = crypto
      .createHash("sha256")
      .update(finalTypedText, "utf8")
      .digest("hex");

    await attempt.save();
  }

  /**
   * -------------------------------------------------------
   * Create permanent result
   * -------------------------------------------------------
   */
  let result;

  try {
    result = await TypingResult.create({
      userId: userId(req),

      attemptId: attempt._id,

      examId: attempt.examId,

      passageId: attempt.passageId,

      engineId,

      examType: exam.examType,

      language: exam.language,

      elapsedSeconds: elapsed,

      /**
       * -----------------------------------------------------
       * Universal core typing result
       * -----------------------------------------------------
       */
      coreResult: core,

      /**
       * -----------------------------------------------------
       * Exam-specific result
       * -----------------------------------------------------
       *
       * IMPORTANT:
       * Store the complete official engine result.
       */
      officialResult: official ?? null,

      /**
       * -----------------------------------------------------
       * Official calculation availability
       * -----------------------------------------------------
       */
      officialCalculationAvailable: Boolean(official),

      officialCalculationReason: official
        ? null
        : "Exam-specific calculation is not available.",

      /**
       * -----------------------------------------------------
       * Marks
       * -----------------------------------------------------
       */
      marksObtained: getNumberOrNull(
        official?.marksObtained ?? official?.marks,
      ),

      maxMarks: getNumberOrNull(official?.maximumMarks ?? official?.maxMarks),

      /**
       * -----------------------------------------------------
       * Final score
       * -----------------------------------------------------
       */
      finalScore: getNumberOrNull(official?.finalScore ?? official?.score),

      /**
       * -----------------------------------------------------
       * Qualification
       * -----------------------------------------------------
       */
      qualified: getQualified(official),

      qualificationReason: getQualificationReason(official),

      /**
       * -----------------------------------------------------
       * Calculation audit
       * -----------------------------------------------------
       *
       * Policy/formula version fields are intentionally
       * removed.
       */
      calculation: {
        calculatedAt: new Date(),

        engineVersion: official?.engineVersion ?? "1.0.0",
      },
    });
  } catch (error) {
    /**
     * -----------------------------------------------------
     * Duplicate result protection
     * -----------------------------------------------------
     */
    if (error?.code === 11000) {
      result = await TypingResult.findOne({
        attemptId: attempt._id,
      });

      if (!result) {
        throw error;
      }
    } else {
      throw error;
    }
  }

  /**
   * -------------------------------------------------------
   * Return result
   * -------------------------------------------------------
   */
  return ok(
    res,
    {
      result: serializeTypingResult(result),
      idempotent: false,
    },
    201,
  );
}

/**
 * -------------------------------------------------------
 * Serialize Typing Result
 * -------------------------------------------------------
 */

/**
 * =========================================================
 * GET RESULT
 * =========================================================
 */
export async function getResult(req, res) {
  const result = await TypingResult.findOne({
    attemptId: req.validatedParams.attemptId,

    userId: userId(req),
  });

  if (!result) {
    return fail(res, 404, "Result not found");
  }

  return ok(res, serializeTypingResult(result));
}

/**
 * =========================================================
 * GET ATTEMPT
 * =========================================================
 */
export async function getAttempt(req, res) {
  const attempt = await TypingAttempt.findOne({
    _id: req.validatedParams.attemptId,

    userId: userId(req),
  }).select("-originalText");

  if (!attempt) {
    return fail(res, 404, "Attempt not found");
  }

  return ok(res, attempt);
}

/**
 * =========================================================
 * HELPERS
 * =========================================================
 */

function getNumberOrNull(value) {
  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

function getQualified(official) {
  if (typeof official?.qualified === "boolean") {
    return official.qualified;
  }

  if (typeof official?.passed === "boolean") {
    return official.passed;
  }

  if (official?.status === "PASS") {
    return true;
  }

  if (official?.status === "FAIL") {
    return false;
  }

  return null;
}

function getQualificationReason(official) {
  if (typeof official?.qualificationReason === "string") {
    return official.qualificationReason;
  }

  if (typeof official?.qualification?.reason === "string") {
    return official.qualification.reason;
  }

  const qualified = getQualified(official);

  if (qualified === true) {
    return "Qualification threshold satisfied.";
  }

  if (qualified === false) {
    return "Qualification threshold not satisfied.";
  }

  return null;
}
