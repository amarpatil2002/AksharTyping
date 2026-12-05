import crypto from "node:crypto";

import TypingExam from "../models/TypingExam.js";
import TypingPassage from "../models/TypingPassage.js";
import TypingAttempt from "../models/TypingAttempt.js";
import TypingResult from "../models/TypingResult.js";
import ExamSpecification from "../models/ExamSpecification.js";
import User from "../../../models/User.js";
import mongoose from "mongoose";

import {
  calculateCoreResultByType,
  calculateExamResult,
  MPSC_EXAMS,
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
 */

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

export async function startAttempt(req, res) {
  const { examId, passageId } = req.validatedBody;

  // --------------------------------------------------
  // AUTHENTICATED USER
  // --------------------------------------------------

  const authenticatedUserId = req.user ? userId(req) : null;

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
   * Determine access from passage
   * -------------------------------------------------------
   */

  const isDemo = passage.guestAccess === true;

  // Regular passages require authentication.
  // Guest passages allow both guests and logged-in users.
  if (!isDemo && !authenticatedUserId) {
    return fail(res, 401, "Authentication required.");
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
   * Validate passage word limit
   * -------------------------------------------------------
   */

  const passageWords = String(passage.text || "")
    .trim()
    .split(/\s+/u)
    .filter(Boolean).length;

  if (passageWords > 1000) {
    return fail(res, 422, "Passage cannot contain more than 1000 words.");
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

    typedText: "",

    startedAt,

    status: "STARTED",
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
 * SERIALIZE TYPING RESULT
 * =========================================================
 */

function serializeTypingResult(result) {
  if (!result) return null;

  const data = result.toObject ? result.toObject() : result;
  const rawExamResult = data.officialResult ?? null;

  let examResult = null;

  if (rawExamResult) {
    const {
      details,
      metrics,
      errorBreakdown,
      performanceAnalysis,

      expectedWords,
      typedWords,
      correctWords,
      incorrectWords,
      missingWords,
      extraWords,
      accuracy,
      grossWpm,
      correctWpm,
      elapsedSeconds: examElapsedSeconds,

      marksObtained,
      maximumMarks,
      percentage,
      minimumWpm,
      minimumPassingMarks,
      speedPassed,
      marksPassed,
      passed,
      status,

      ...cleanExamResult
    } = rawExamResult;

    examResult = cleanExamResult;

    // Preserve SSC's exam-specific error assessment.
    if (rawExamResult.assessmentType !== "QUALIFYING_ONLY") {
      delete examResult.errors;
    }
  }

  return {
    attemptId: data.attemptId,
    userId: data.userId,
    examId: data.examId,
    passageId: data.passageId,

    examType: data.examType,
    categoryGroup: data.categoryGroup ?? null,
    language: data.language,
    elapsedSeconds: data.elapsedSeconds,

    // Generic typing result.
    coreResult: data.coreResult ?? null,

    // Exam-specific assessment.
    examResult,

    // Typing performance analytics.
    analytics: data.analytics ?? {
      available: false,
      intervalSeconds: 5,
      speedTimeline: [],
    },

    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

/**
 * =========================================================
 * HELPERS
 * =========================================================
 */

function numberOrNull(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

/**
 * =========================================================
 * TYPING ANALYTICS
 * =========================================================
 *
 * Expected event:
 *
 * {
 *   sequence: 1,
 *   elapsedMs: 1200
 * }
 *
 * One event represents one completed word.
 *
 * Timeline:
 * - 5-second intervals
 * - words typed in each interval
 * - cumulative words
 * - gross WPM for each interval
 *
 * This does not modify TypingAttempt.
 */

function calculateTypingAnalytics({
  typingEvents = [],
  elapsedSeconds,
  typedText,
  examType,
  intervalSeconds = 5,
}) {
  const unavailable = {
    available: false,
    intervalSeconds,
    speedTimeline: [],
  };

  // Word-completion events are not sufficient for
  // character-only exams.
  if (examType === "CHARACTER") {
    return unavailable;
  }

  if (
    !Array.isArray(typingEvents) ||
    typingEvents.length === 0 ||
    typeof typedText !== "string" ||
    !Number.isFinite(elapsedSeconds) ||
    elapsedSeconds <= 0 ||
    !Number.isInteger(intervalSeconds) ||
    intervalSeconds <= 0
  ) {
    return unavailable;
  }

  const finalWords = typedText.trim()
    ? typedText.trim().split(/\s+/u).filter(Boolean)
    : [];

  const totalTypedWords = finalWords.length;

  // The frontend must send one event per completed word.
  if (totalTypedWords === 0 || typingEvents.length !== totalTypedWords) {
    return unavailable;
  }

  const events = [];
  let previousElapsedMs = -1;

  for (let index = 0; index < typingEvents.length; index += 1) {
    const event = typingEvents[index];

    if (
      !event ||
      event.sequence !== index + 1 ||
      !Number.isFinite(event.elapsedMs) ||
      event.elapsedMs < 0 ||
      event.elapsedMs < previousElapsedMs
    ) {
      return unavailable;
    }

    // Reject events beyond the server-calculated attempt time.
    if (event.elapsedMs > elapsedSeconds * 1000) {
      return unavailable;
    }

    previousElapsedMs = event.elapsedMs;

    events.push({
      elapsedSeconds: event.elapsedMs / 1000,
    });
  }

  const bucketCount = Math.ceil(elapsedSeconds / intervalSeconds);

  const buckets = Array.from({ length: bucketCount }, (_, index) => ({
    interval: index + 1,

    startSeconds: index * intervalSeconds,

    endSeconds: Math.min((index + 1) * intervalSeconds, elapsedSeconds),

    wordsTyped: 0,
    cumulativeWords: 0,
    grossWpm: 0,
  }));

  // Assign each word-completion event to its time interval.
  for (const event of events) {
    const bucketIndex = Math.min(
      Math.floor(event.elapsedSeconds / intervalSeconds),
      bucketCount - 1,
    );

    buckets[bucketIndex].wordsTyped += 1;
  }

  let cumulativeWords = 0;

  for (const bucket of buckets) {
    cumulativeWords += bucket.wordsTyped;

    bucket.cumulativeWords = cumulativeWords;

    const actualIntervalSeconds = bucket.endSeconds - bucket.startSeconds;

    bucket.grossWpm =
      actualIntervalSeconds > 0
        ? Number(((bucket.wordsTyped / actualIntervalSeconds) * 60).toFixed(2))
        : 0;
  }

  return {
    available: true,
    intervalSeconds,
    speedTimeline: buckets,
  };
}

/**
 * =========================================================
 * SUBMIT ATTEMPT
 * =========================================================
 */

export async function submitAttempt(req, res) {
  const { typedText, submissionId, typingEvents = [] } = req.validatedBody;

  // --------------------------------------------------
  // AUTHENTICATED USER
  // --------------------------------------------------

  const authenticatedUserId = req.user ? userId(req) : null;

  // --------------------------------------------------
  // FIND ATTEMPT
  // --------------------------------------------------

  const attempt = await TypingAttempt.findById(req.validatedParams.attemptId);

  if (!attempt) {
    return fail(res, 404, "Attempt not found");
  }

  // --------------------------------------------------
  // IDENTIFY DEMO / REGULAR FROM PASSAGE
  // --------------------------------------------------

  const passage = await TypingPassage.findOne({
    _id: attempt.passageId,
    examId: attempt.examId,
  })
    .select("guestAccess")
    .lean();

  if (!passage) {
    return fail(res, 404, "Passage not found");
  }

  const isDemo = passage.guestAccess === true;

  // --------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------

  // Regular attempts require authentication and ownership.
  // Guest-access attempts work for guests and logged-in users.

  if (!isDemo) {
    if (!authenticatedUserId) {
      return fail(res, 401, "Authentication required.");
    }

    if (String(attempt.userId) !== String(authenticatedUserId)) {
      return fail(res, 404, "Attempt not found");
    }
  }

  // --------------------------------------------------
  // IDEMPOTENT RECOVERY
  // --------------------------------------------------

  let recoveringSubmittedAttempt = false;

  if (attempt.status === "SUBMITTED") {
    const existingResult = await TypingResult.findOne({
      attemptId: attempt._id,
    });

    if (existingResult) {
      const responseResult = serializeTypingResult(existingResult);

      if (isDemo) {
        await TypingResult.deleteOne({
          _id: existingResult._id,
          isDemo: true,
        });

        await TypingAttempt.deleteOne({
          _id: attempt._id,
        });
      }

      return ok(res, {
        result: responseResult,
        idempotent: true,
      });
    }

    recoveringSubmittedAttempt = true;
  }

  // --------------------------------------------------
  // VALIDATE ATTEMPT STATE
  // --------------------------------------------------

  if (attempt.status !== "STARTED" && !recoveringSubmittedAttempt) {
    return fail(res, 409, "This attempt can no longer be submitted.");
  }

  // --------------------------------------------------
  // FIND EXAM
  // --------------------------------------------------

  const exam = await TypingExam.findById(attempt.examId);

  if (!exam) {
    return fail(res, 404, "Exam not found");
  }

  const examCode = typeof exam.code === "string" ? exam.code.trim() : "";

  if (!examCode) {
    return fail(res, 500, "Exam code is not configured correctly.");
  }

  // --------------------------------------------------
  // VALIDATE EXAM CONFIGURATION
  // --------------------------------------------------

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

  // --------------------------------------------------
  // ELAPSED TIME
  // --------------------------------------------------

  const now =
    recoveringSubmittedAttempt && attempt.submittedAt
      ? attempt.submittedAt
      : new Date();

  const startedAt = new Date(attempt.startedAt);

  const startedAtMs = startedAt.getTime();
  const nowMs = new Date(now).getTime();

  if (
    !Number.isFinite(startedAtMs) ||
    !Number.isFinite(nowMs) ||
    nowMs < startedAtMs
  ) {
    return fail(res, 400, "Invalid attempt timing information.");
  }

  const elapsed = Math.max(
    0.001,
    Math.min((nowMs - startedAtMs) / 1000, durationSeconds),
  );

  // --------------------------------------------------
  // FINAL TYPED TEXT
  // --------------------------------------------------

  const finalTypedText = recoveringSubmittedAttempt
    ? attempt.typedText
    : typedText;

  if (typeof finalTypedText !== "string") {
    return fail(res, 400, "Invalid typed text.");
  }

  // --------------------------------------------------
  // MINIMUM TYPING REQUIREMENT
  // --------------------------------------------------

  if (!isDemo) {
    let requiredUnits = 0;
    let typedUnits = 0;

    if (exam.examType === "WORD" || exam.examType === "HYBRID") {
      requiredUnits = String(attempt.originalText || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;

      typedUnits = finalTypedText.trim().split(/\s+/).filter(Boolean).length;
    }

    if (exam.examType === "CHARACTER") {
      requiredUnits = String(attempt.originalText || "").length;

      typedUnits = finalTypedText.length;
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
  }

  // --------------------------------------------------
  // CANDIDATE CATEGORY
  // --------------------------------------------------

  const isMpscExam = Boolean(MPSC_EXAMS[examCode]);

  let categoryGroup = null;

  // Guest-access attempts never fetch candidate information.
  if (!isDemo) {
    if (!authenticatedUserId) {
      return fail(res, 401, "Authentication required.");
    }

    // ------------------------------------------------
    // MPSC CANDIDATE CATEGORY
    // ------------------------------------------------

    if (isMpscExam) {
      // Reuse the category snapshot if this is a retry.
      const savedCategory = String(attempt.categoryGroup || "")
        .trim()
        .toUpperCase();

      if (savedCategory === "OPEN" || savedCategory === "RESERVED") {
        categoryGroup = savedCategory;
      } else {
        // Fetch category from authenticated user's profile.
        // Never accept categoryGroup from request body.
        const User = mongoose.model("User");

        const user = await User.findById(authenticatedUserId)
          .select("categoryGroup")
          .lean();

        if (!user) {
          return fail(res, 404, "User not found.");
        }

        const profileCategory = String(user.categoryGroup || "OPEN")
          .trim()
          .toUpperCase();

        if (!["OPEN", "RESERVED"].includes(profileCategory)) {
          return fail(res, 500, "User category is not configured correctly.");
        }

        categoryGroup = profileCategory;
      }

      // Snapshot category on the attempt.
      attempt.categoryGroup = categoryGroup;
      await attempt.save();
    }
  }

  // Guest-access attempts keep categoryGroup null.
  // No candidate profile lookup is performed for them.

  // --------------------------------------------------
  // PART 1: CORE RESULT
  // --------------------------------------------------

  const core = calculateCoreResultByType({
    engineId: examCode,
    examType: exam.examType,
    language: exam.language,
    expectedText: attempt.originalText,
    typedText: finalTypedText,
    elapsedSeconds: elapsed,
  });

  if (!core) {
    return fail(res, 500, "Core typing calculation failed.");
  }

  // --------------------------------------------------
  // PART 2: EXAM-SPECIFIC RESULT
  // --------------------------------------------------

  const rawExamResult = calculateExamResult({
    engineId: examCode,
    coreResult: core,
    elapsedSeconds: elapsed,
    categoryGroup,
  });

  // --------------------------------------------------
  // STANDARDIZE EXAM RESULT
  // --------------------------------------------------

  function normalizeExamResult(raw, coreResult) {
    if (!raw) {
      return {
        engineId: examCode,
        assessmentType: "CUSTOM",
        calculationAvailable: false,

        marks: null,
        speed: null,

        qualification: {
          type: "CUSTOM",
          passed: null,
          status: "NOT_CALCULATED",
          reasons: ["EXAM_CALCULATION_UNAVAILABLE"],
        },

        verification: {
          officialCalculationAvailable: false,
          reason: "Exam calculation is unavailable.",
        },
      };
    }

    const rawQualification = raw.qualification ?? {};
    const rawMarks = raw.marks ?? {};
    const rawSpeed = raw.speed ?? {};

    // --------------------------------------------------
    // ASSESSMENT TYPE
    // --------------------------------------------------

    const hasMarks =
      rawMarks.maximum != null ||
      raw.maximumMarks != null ||
      raw.maxMarks != null;

    const hasSpeed =
      rawSpeed.value != null ||
      raw.minimumWpm != null ||
      rawQualification.minimumWpm != null ||
      raw.target?.minimum != null;

    const assessmentType =
      raw.assessmentType ??
      (hasMarks && hasSpeed
        ? "MARKS_AND_SPEED"
        : hasMarks
          ? "MARKS_ONLY"
          : hasSpeed
            ? "SPEED_ONLY"
            : "CUSTOM");

    // --------------------------------------------------
    // CALCULATION AVAILABILITY
    // --------------------------------------------------

    const calculationAvailable =
      raw.calculationAvailable ??
      raw.calculation?.applicationCalculationAvailable ??
      raw.marks?.calculationAvailable ??
      true;

    // --------------------------------------------------
    // MARKS
    // --------------------------------------------------

    let marks = null;

    if (
      assessmentType === "MARKS_AND_SPEED" ||
      assessmentType === "MARKS_ONLY"
    ) {
      const obtained = numberOrNull(rawMarks.obtained ?? raw.marksObtained);

      const maximum = numberOrNull(
        rawMarks.maximum ?? raw.maximumMarks ?? raw.maxMarks,
      );

      const minimumPassingMarks = numberOrNull(
        rawMarks.minimumPassingMarks ??
          rawQualification.minimumPassingMarks ??
          raw.minimumPassingMarks,
      );

      let marksPassed = null;

      if (typeof rawMarks.passed === "boolean") {
        marksPassed = rawMarks.passed;
      } else if (typeof rawQualification.marksPassed === "boolean") {
        marksPassed = rawQualification.marksPassed;
      } else if (obtained !== null && minimumPassingMarks !== null) {
        marksPassed = obtained >= minimumPassingMarks;
      }

      if (!calculationAvailable) {
        marksPassed = null;
      }

      marks = {
        obtained,
        maximum,
        percentage: numberOrNull(rawMarks.percentage ?? raw.percentage),
        minimumPassingMarks,
        passed: marksPassed,
      };
    }

    // --------------------------------------------------
    // SPEED
    // --------------------------------------------------

    let speed = null;

    if (
      assessmentType === "MARKS_AND_SPEED" ||
      assessmentType === "SPEED_ONLY" ||
      assessmentType === "QUALIFYING_ONLY"
    ) {
      const wordCore =
        coreResult?.word ?? coreResult?.hybrid?.word ?? coreResult ?? {};

      const characterCore =
        coreResult?.character ?? coreResult?.hybrid?.character ?? {};

      const unit =
        rawSpeed.unit ??
        raw.target?.unit ??
        (exam.examType === "CHARACTER" ? "CPM" : "WPM");

      const value = numberOrNull(
        rawSpeed.value ??
          (unit === "CPM" ? characterCore.correctCpm : wordCore.correctWpm) ??
          raw.correctWpm,
      );

      const required = numberOrNull(
        rawSpeed.required ??
          raw.minimumWpm ??
          raw.minimumCpm ??
          rawQualification.minimumWpm ??
          rawQualification.minimumCpm ??
          raw.target?.minimum,
      );

      let speedPassed = null;

      if (typeof rawSpeed.passed === "boolean") {
        speedPassed = rawSpeed.passed;
      } else if (typeof rawQualification.speedPassed === "boolean") {
        speedPassed = rawQualification.speedPassed;
      } else if (typeof raw.speedPassed === "boolean") {
        speedPassed = raw.speedPassed;
      } else if (value !== null && required !== null) {
        speedPassed = value >= required;
      }

      if (!calculationAvailable) {
        speedPassed = null;
      }

      speed = {
        value,
        unit,
        required,
        passed: speedPassed,
      };
    }

    // --------------------------------------------------
    // EXAM-SPECIFIC ERROR ASSESSMENT
    // --------------------------------------------------

    const errors =
      assessmentType === "QUALIFYING_ONLY" ? (raw.errors ?? null) : null;

    // --------------------------------------------------
    // QUALIFICATION
    // --------------------------------------------------

    let passed = null;

    if (typeof rawQualification.passed === "boolean") {
      passed = rawQualification.passed;
    } else if (typeof raw.passed === "boolean") {
      passed = raw.passed;
    } else if (typeof raw.qualified === "boolean") {
      passed = raw.qualified;
    } else if (calculationAvailable) {
      if (assessmentType === "MARKS_AND_SPEED") {
        passed =
          marks?.passed != null && speed?.passed != null
            ? marks.passed && speed.passed
            : null;
      } else if (assessmentType === "MARKS_ONLY") {
        passed = marks?.passed ?? null;
      } else if (assessmentType === "SPEED_ONLY") {
        passed = speed?.passed ?? null;
      } else if (assessmentType === "QUALIFYING_ONLY") {
        passed =
          speed?.passed != null && errors?.passed != null
            ? speed.passed && errors.passed
            : null;
      }
    }

    const reasons = Array.isArray(rawQualification.reasons)
      ? [...rawQualification.reasons]
      : [];

    if (passed === false && reasons.length === 0) {
      if (speed?.passed === false) {
        reasons.push("MINIMUM_SPEED_NOT_MET");
      }

      if (marks?.passed === false) {
        reasons.push("MINIMUM_PASSING_MARKS_NOT_MET");
      }

      if (errors?.passed === false) {
        reasons.push("ERROR_LIMIT_EXCEEDED");
      }
    }

    const qualification = {
      type:
        rawQualification.type ??
        (assessmentType === "SPEED_ONLY"
          ? "MINIMUM_SPEED"
          : assessmentType === "MARKS_ONLY"
            ? "MINIMUM_MARKS"
            : assessmentType === "MARKS_AND_SPEED"
              ? "MARKS_AND_SPEED"
              : assessmentType === "QUALIFYING_ONLY"
                ? "SPEED_AND_ERROR_LIMIT"
                : "CUSTOM"),

      passed,

      status:
        rawQualification.status ??
        (passed === true
          ? "QUALIFIED"
          : passed === false
            ? "NOT_QUALIFIED"
            : "NOT_CALCULATED"),

      reasons,
    };

    // Preserve useful qualification thresholds and flags.
    for (const field of [
      "minimumWpm",
      "minimumCpm",
      "minimumPassingMarks",
      "minimumMarks",
      "speedPassed",
      "marksPassed",
      "errorPassed",
    ]) {
      if (rawQualification[field] !== undefined) {
        qualification[field] = rawQualification[field];
      }
    }

    if (qualification.speedPassed === undefined) {
      qualification.speedPassed = speed?.passed ?? null;
    }

    if (qualification.marksPassed === undefined) {
      qualification.marksPassed = marks?.passed ?? null;
    }

    if (qualification.errorPassed === undefined) {
      qualification.errorPassed = errors?.passed ?? null;
    }

    // --------------------------------------------------
    // STANDARDIZED RESULT
    // --------------------------------------------------

    const normalized = {
      engineId: raw.engineId ?? examCode,

      assessmentType,
      calculationAvailable: Boolean(calculationAvailable),

      marks,
      speed,

      qualification,

      verification: {
        officialCalculationAvailable:
          raw.verification?.officialCalculationAvailable ??
          raw.officialCalculationAvailable ??
          raw.calculation?.officialCalculationAvailable ??
          false,

        reason:
          raw.verification?.reason ??
          raw.officialCalculationReason ??
          raw.calculation?.verificationNote ??
          null,
      },
    };

    // Preserve exam identity where supplied.
    for (const field of [
      "authority",
      "exam",
      "post",
      "language",
      "examType",
      "policyStatus",
      "phase",
      "section",
      "tier",
    ]) {
      if (raw[field] !== undefined) {
        normalized[field] = raw[field];
      }
    }

    // Preserve exam-specific error assessment.
    if (errors !== null) {
      normalized.errors = errors;
    }

    // Preserve test configuration.
    if (raw.test !== undefined) {
      normalized.test = raw.test;
    }

    // Preserve official source reference.
    if (raw.officialSource !== undefined) {
      normalized.officialSource = raw.officialSource;
    }

    // Keep useful formula metadata without version fields.
    if (raw.calculation) {
      normalized.calculation = {
        applicationCalculationAvailable:
          raw.calculation.applicationCalculationAvailable ??
          calculationAvailable,

        officialCalculationAvailable:
          raw.calculation.officialCalculationAvailable ??
          normalized.verification.officialCalculationAvailable,

        formulaType: raw.calculation.formulaType ?? null,

        expression: raw.calculation.expression ?? null,

        calculatedAt: raw.calculation.calculatedAt ?? null,
      };
    }

    return normalized;
  }

  const examResult = normalizeExamResult(rawExamResult, core);

  // --------------------------------------------------
  // PART 3: CALCULATE TYPING TIMELINE
  // --------------------------------------------------

  const analytics = calculateTypingAnalytics({
    typingEvents,
    elapsedSeconds: elapsed,
    typedText: finalTypedText,
    examType: exam.examType,
    intervalSeconds: 5,
  });

  // --------------------------------------------------
  // PERSIST SUBMITTED STATE
  // --------------------------------------------------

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

  // --------------------------------------------------
  // CREATE RESULT
  // --------------------------------------------------

  let result;

  try {
    result = await TypingResult.create({
      userId: isDemo ? null : authenticatedUserId,

      attemptId: attempt._id,
      examId: attempt.examId,
      passageId: attempt.passageId,

      isDemo,

      examType: exam.examType,

      // Save MPSC category snapshot.
      // Guest-access and non-MPSC attempts use null.
      categoryGroup: isMpscExam && !isDemo ? categoryGroup : null,

      language: exam.language,
      elapsedSeconds: elapsed,

      // Generic typing calculation.
      coreResult: core,

      // Exam-specific calculation.
      officialResult: examResult,

      // Typing performance timeline.
      analytics,

      officialCalculationAvailable:
        examResult.verification.officialCalculationAvailable,

      officialCalculationReason:
        examResult.verification.reason ??
        "Official exam calculation is not verified.",

      // Legacy database fields.
      marksObtained: examResult.marks?.obtained ?? null,

      maxMarks: examResult.marks?.maximum ?? null,

      finalScore: numberOrNull(
        rawExamResult?.finalScore ?? rawExamResult?.score,
      ),

      qualified: examResult.qualification.passed,

      qualificationReason: examResult.qualification.reasons.join(", ") || null,

      // Formula metadata without engine version.
      formulaSnapshot: rawExamResult
        ? {
            engineId: rawExamResult.engineId ?? examCode,

            assessmentType: examResult.assessmentType,

            formulaType:
              rawExamResult.calculation?.formulaType ??
              rawExamResult.marks?.formulaType ??
              null,

            expression:
              rawExamResult.calculation?.expression ??
              rawExamResult.marks?.expression ??
              null,

            officialCalculationAvailable:
              examResult.verification.officialCalculationAvailable,

            applicationCalculationAvailable: examResult.calculationAvailable,

            verificationNote: examResult.verification.reason,
          }
        : null,

      calculation: {
        calculatedAt: new Date(),
      },
    });
  } catch (error) {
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

  // --------------------------------------------------
  // SERIALIZE RESULT
  // --------------------------------------------------

  const responseResult = serializeTypingResult(result);

  // --------------------------------------------------
  // DELETE GUEST-ACCESS RECORDS
  // --------------------------------------------------

  if (isDemo) {
    // Delete guest result after preparing response.
    await TypingResult.deleteOne({
      _id: result._id,
      attemptId: attempt._id,
      isDemo: true,
    });

    // Delete guest attempt regardless of login status.
    await TypingAttempt.deleteOne({
      _id: attempt._id,
    });
  }

  // --------------------------------------------------
  // RESPONSE
  // --------------------------------------------------

  return ok(
    res,
    {
      result: responseResult,
      idempotent: false,
    },
    201,
  );
}

/**
 * =========================================================
 * GET RESULT
 * =========================================================
 */

export async function getResult(req, res) {
  const authenticatedUserId = userId(req);

  const attemptId = req.validatedParams.attemptId;

  /**
   * Find the user's saved result.
   *
   * Demo results are excluded because demo records
   * are deleted after submission.
   */
  const result = await TypingResult.findOne({
    attemptId,
    userId: authenticatedUserId,
    isDemo: false,
  });

  if (!result) {
    return fail(res, 404, "Result not found.");
  }

  /**
   * Return the previously calculated result.
   *
   * Never recalculate marks or core metrics here.
   */
  return ok(res, {
    result: serializeTypingResult(result),
  });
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
