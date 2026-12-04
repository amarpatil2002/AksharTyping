import crypto from "node:crypto";

import TypingExam from "../models/TypingExam.js";
import TypingPassage from "../models/TypingPassage.js";
import TypingAttempt from "../models/TypingAttempt.js";
import TypingResult from "../models/TypingResult.js";
import ExamSpecification from "../models/ExamSpecification.js";
import mongoose from "mongoose";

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
 * Get all specifications
 *
 * GET /api/v1/admin/exam-specifications
 */
export async function getExamSpecifications(req, res, next) {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);

    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 10, 1),
      100,
    );

    const skip = (page - 1) * limit;

    const [result] = await ExamSpecification.aggregate([
      {
        $lookup: {
          from: "typingexams",
          localField: "examId",
          foreignField: "_id",
          as: "exam",
        },
      },

      {
        $unwind: {
          path: "$exam",
          preserveNullAndEmptyArrays: false,
        },
      },

      {
        $sort: {
          createdAt: -1,
        },
      },

      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],

          metadata: [
            {
              $count: "total",
            },
          ],
        },
      },
    ]);

    const total = result.metadata[0]?.total || 0;

    return res.status(200).json({
      success: true,
      data: result.data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page < Math.ceil(total / limit),
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get specification by examId
 *
 * GET /api/v1/admin/exam-specifications/:examId
 */
export async function getExamSpecification(req, res, next) {
  try {
    const { examId } = req.params;

    if (!mongoose.isValidObjectId(examId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examId",
      });
    }

    const specification = await ExamSpecification.aggregate([
      {
        $match: {
          examId: new mongoose.Types.ObjectId(examId),
        },
      },

      {
        $lookup: {
          from: "typingexams",
          localField: "examId",
          foreignField: "_id",
          as: "exam",
        },
      },

      {
        $unwind: {
          path: "$exam",
          preserveNullAndEmptyArrays: false,
        },
      },

      {
        $limit: 1,
      },
    ]);

    if (!specification.length) {
      return res.status(404).json({
        success: false,
        message: "Exam specification not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: specification[0],
    });
  } catch (error) {
    next(error);
  }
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
// export async function startAttempt(req, res) {
//   const { examId, passageId } = req.validatedBody;

//   /**
//    * -------------------------------------------------------
//    * Find active exam
//    * -------------------------------------------------------
//    */
//   const exam = await TypingExam.findOne({
//     _id: examId,
//     status: "ACTIVE",
//   });

//   if (!exam) {
//     return fail(res, 404, "Active exam not found");
//   }

//   /**
//    * -------------------------------------------------------
//    * Validate duration
//    * -------------------------------------------------------
//    *
//    * Duration belongs to the exam configuration.
//    */
//   const durationSeconds = Number(exam.durationSeconds);

//   if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
//     return fail(res, 500, "Exam duration is not configured correctly.");
//   }

//   /**
//    * -------------------------------------------------------
//    * Find active passage
//    * -------------------------------------------------------
//    */
//   const passage = await TypingPassage.findOne({
//     _id: passageId,
//     examId: exam._id,
//     status: "ACTIVE",
//   });

//   if (!passage) {
//     return fail(res, 404, "Active passage not found for this exam");
//   }

//   /**
//    * -------------------------------------------------------
//    * Validate passage language
//    * -------------------------------------------------------
//    */
//   if (passage.language !== exam.language) {
//     return fail(res, 422, "Passage language must match exam language");
//   }

//   /**
//    * -------------------------------------------------------
//    * Validate demo access
//    * -------------------------------------------------------
//    *
//    * The demo route sets:
//    *
//    *   req.isDemo = true
//    *
//    * Therefore a guest can only start passages where:
//    *
//    *   guestAccess === true
//    *
//    * Authenticated practice requests do not require
//    * guestAccess.
//    */
//   if (req.isDemo === true && passage.guestAccess !== true) {
//     return fail(res, 403, "This passage is not available for demo.");
//   }

//   /**
//    * -------------------------------------------------------
//    * Create attempt
//    * -------------------------------------------------------
//    */
//   const startedAt = new Date();

//   const attempt = await TypingAttempt.create({
//     userId: userId(req),

//     examId: exam._id,

//     passageId: passage._id,

//     originalText: passage.text,

//     startedAt,
//   });

//   return ok(
//     res,
//     {
//       attemptId: attempt.id,

//       examId: exam.id,

//       passageId: passage.id,

//       durationSeconds,

//       startedAt,

//       passage: {
//         title: passage.title,

//         language: passage.language,

//         text: passage.text,
//       },
//     },
//     201,
//   );
// }

export async function startAttempt(req, res) {
  const { examId, passageId } = req.validatedBody;

  const isDemo = req.isDemo === true;

  /**
   * -------------------------------------------------------
   * Validate user
   * -------------------------------------------------------
   */

  const authenticatedUserId = req.user ? userId(req) : null;

  if (!isDemo && !authenticatedUserId) {
    return fail(res, 401, "Authentication required.");
  }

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
    return fail(res, 404, "Active exam not found.");
  }

  /**
   * -------------------------------------------------------
   * Validate duration
   * -------------------------------------------------------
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
    return fail(res, 404, "Active passage not found for this exam.");
  }

  /**
   * -------------------------------------------------------
   * Validate passage language
   * -------------------------------------------------------
   */

  if (passage.language !== exam.language) {
    return fail(res, 422, "Passage language must match exam language.");
  }

  /**
   * -------------------------------------------------------
   * Validate demo access
   * -------------------------------------------------------
   */

  if (isDemo && passage.guestAccess !== true) {
    return fail(res, 403, "This passage is not available for demo.");
  }

  /**
   * -------------------------------------------------------
   * Create attempt
   * -------------------------------------------------------
   */

  const startedAt = new Date();

  const attempt = await TypingAttempt.create({
    userId: authenticatedUserId,

    examId: exam._id,

    passageId: passage._id,

    originalText: passage.text,

    startedAt,

    isDemo,
  });

  /**
   * -------------------------------------------------------
   * Success response
   * -------------------------------------------------------
   */

  return ok(
    res,
    {
      attemptId: attempt.id,

      examId: exam.id,

      passageId: passage.id,

      durationSeconds,

      startedAt,

      isDemo,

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
   * Validate exam code
   * -------------------------------------------------------
   *
   * The exam code is the stable identifier used by
   * the calculation engine.
   */
  const examCode = typeof exam.code === "string" ? exam.code.trim() : "";

  if (!examCode) {
    return fail(res, 500, "Exam code is not configured correctly.");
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
   * 2. At least 2/3 of the passage has been typed.
   *
   * WORD / HYBRID      -> words
   * CHARACTER          -> characters
   *
   * This checks TYPED content, not CORRECT content.
   */
  let requiredUnits = 0;
  let typedUnits = 0;

  if (exam.examType === "WORD" || exam.examType === "HYBRID") {
    requiredUnits = String(attempt.originalText || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    typedUnits = String(finalTypedText || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
  }

  if (exam.examType === "CHARACTER") {
    requiredUnits = String(attempt.originalText || "").length;

    typedUnits = String(finalTypedText || "").length;
  }

  const minimumTypedUnits = Math.ceil((requiredUnits * 2) / 3);

  const examFinished = elapsed >= durationSeconds;

  if (!examFinished && typedUnits < minimumTypedUnits) {
    const unit = exam.examType === "CHARACTER" ? "characters" : "words";

    return fail(
      res,
      400,
      `You must type at least ${minimumTypedUnits} ${unit} before submitting.`,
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
    engineId: examCode,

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
   * The engine identified by examCode
   * decides the official/application-specific
   * calculation.
   */
  const official = calculateExamResult({
    engineId: examCode,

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

      examCode,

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

export async function cleanupDemoAttempt(req, res, next) {
  try {
    const { attemptId } = req.validatedParams;

    /**
     * -------------------------------------------------------
     * Find demo attempt
     * -------------------------------------------------------
     *
     * Demo attempts have userId === null.
     */
    const attempt = await TypingAttempt.findOne({
      _id: attemptId,
      userId: null,
    });

    if (!attempt) {
      return ok(res, {
        deleted: true,
      });
    }

    /**
     * -------------------------------------------------------
     * Verify passage is a demo passage
     * -------------------------------------------------------
     */
    const passage = await TypingPassage.findById(attempt.passageId);

    if (!passage || passage.guestAccess !== true) {
      return fail(res, 403, "This is not a demo attempt.");
    }

    /**
     * -------------------------------------------------------
     * Delete demo result
     * -------------------------------------------------------
     */
    await TypingResult.deleteOne({
      attemptId: attempt._id,
    });

    /**
     * -------------------------------------------------------
     * Delete demo attempt
     * -------------------------------------------------------
     */
    await TypingAttempt.deleteOne({
      _id: attempt._id,
    });

    return ok(res, {
      deleted: true,
    });
  } catch (error) {
    next(error);
  }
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
