import crypto from "node:crypto";
import mongoose from "mongoose";

import TypingExam from "../models/TypingExam.js";
import TypingPassage from "../models/TypingPassage.js";
import TypingAttempt from "../models/TypingAttempt.js";
import TypingResult from "../models/TypingResult.js";
import ExamSpecification from "../models/ExamSpecification.js";
import User from "../../../models/User.js";
import { hashGuestAccessToken } from "../../../middleware/attemptAccess.js";

import {
  calculateCoreResultByType,
  calculateExamResult,
} from "../engines/examCalculation.engine.js";

import { fail, ok } from "../utils/http.js";

function userId(req) {
  return req.user?.id || req.user?._id || req.user?.userId;
}

function positiveMinutes(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function demoResultExpiry() {
  return new Date(
    Date.now() + positiveMinutes("DEMO_RESULT_RETENTION_MINUTES", 30) * 60_000,
  );
}

export function buildCalculationUser({
  isDemo,
  profile,
  categorySnapshot = null,
}) {
  if (isDemo || !profile) return null;

  const user = {
    _id: profile._id,
    name: profile.name,
    email: profile.email,
    emailVerified: profile.emailVerified,
    avatarUrl: profile.avatarUrl,
    role: profile.role,
    status: profile.status,
    categoryGroup: profile.categoryGroup,
    lastLoginAt: profile.lastLoginAt,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };

  if (categorySnapshot) {
    user.categoryGroup = categorySnapshot;
  }

  return user;
}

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

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;
const MAX_LIST_SIZE = 100;

// Exam fields the UI needs (the _id is included by default).
const EXAM_FIELDS =
  "name code authority post language examType durationSeconds state scope textMetadata";

// List cards: summary only.
const LIST_FIELDS = [
  "-_id",
  "examId",
  "quickFacts",
  "typingRules.passageWordCount",
  "speedRequirements",
  "qualification.mode",
  "qualification.minimumMarks",
  "scoring.enabled",
  "scoring.maximumMarks",
  "scoring.minimumPassingMarks",
  "specVersion",
].join(" ");

// Detail page: everything for display, minus internal fields.
const DETAIL_HIDDEN_FIELDS =
  "-_id -__v -status -createdBy -updatedBy -createdAt -updatedAt";

const populateExam = {
  path: "examId",
  select: EXAM_FIELDS,
  match: { status: "ACTIVE" },
};

const setCacheHeaders = (res) =>
  res.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600");

// Split the populated exam from the specification: { exam, specification }.
const shapeResponse = ({ examId: exam, ...specification }) => ({
  exam,
  specification: { ...specification, examId: exam._id },
});

// GET /exam-specifications
export async function getExamSpecifications(req, res, next) {
  try {
    const specs = await ExamSpecification.find({ status: "PUBLISHED" })
      .select(LIST_FIELDS)
      .populate(populateExam)
      .sort({ createdAt: -1, _id: -1 })
      .limit(MAX_LIST_SIZE)
      .lean();

    // Drop specs whose exam is inactive or missing.
    const data = specs.filter((spec) => spec.examId).map(shapeResponse);

    setCacheHeaders(res);

    return res.status(200).json({ success: true, data });
  } catch (error) {
    return next(error);
  }
}

// GET /exam-specifications/:examId
// GET /exam-specifications/:examId
export async function getExamSpecification(req, res, next) {
  try {
    const { examId } = req.params;

    if (!OBJECT_ID_RE.test(examId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid exam ID.",
      });
    }

    const specification = await ExamSpecification.findOne({
      examId,
      status: "PUBLISHED",
    })
      .select(DETAIL_HIDDEN_FIELDS)
      .lean();

    if (!specification) {
      return res.status(404).json({
        success: false,
        message: "Exam specification not found.",
      });
    }

    setCacheHeaders(res);

    return res.status(200).json({
      success: true,
      message: "Exam specification retrieved successfully.",
      data: specification,
    });
  } catch (error) {
    return next(error);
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
 */

export async function startAttempt(req, res) {
  const { examId, passageId } = req.validatedBody;

  const authenticatedUserId = req.user ? userId(req) : null;

  const exam = await TypingExam.findOne({
    _id: examId,
    status: "ACTIVE",
  });

  if (!exam) {
    return fail(res, 404, "Active exam not found.");
  }

  const durationSeconds = Number(exam.durationSeconds);

  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return fail(res, 500, "Exam duration is not configured correctly.");
  }

  const passage = await TypingPassage.findOne({
    _id: passageId,
    examId: exam._id,
    status: "ACTIVE",
  });

  if (!passage) {
    return fail(res, 404, "Active passage not found for this exam.");
  }

  const isDemo = passage.guestAccess === true;

  if (req.isDemo === true && !isDemo) {
    return fail(
      res,
      403,
      "Only demo passages can be started from this endpoint.",
    );
  }

  if (req.isDemo === false && isDemo) {
    return fail(res, 403, "Demo passages must use the demo start endpoint.");
  }

  if (!isDemo && !authenticatedUserId) {
    return fail(res, 401, "Authentication required.");
  }

  if (passage.language !== exam.language) {
    return fail(res, 422, "Passage language must match exam language.");
  }

  const passageWords = String(passage.text || "")
    .trim()
    .split(/\s+/u)
    .filter(Boolean).length;

  if (passageWords > 1000) {
    return fail(res, 422, "Passage cannot contain more than 1000 words.");
  }

  const startedAt = new Date();

  const isGuestDemo = isDemo && !authenticatedUserId;

  const guestAccessToken = isGuestDemo
    ? crypto.randomBytes(32).toString("base64url")
    : null;

  const recoverySeconds =
    positiveMinutes("DEMO_ATTEMPT_RECOVERY_MINUTES", 10) * 60;

  const expiresAt = isDemo
    ? new Date(startedAt.getTime() + (durationSeconds + recoverySeconds) * 1000)
    : null;

  const attempt = await TypingAttempt.create({
    userId: authenticatedUserId || null,

    guestAccessTokenHash: guestAccessToken
      ? hashGuestAccessToken(guestAccessToken)
      : null,

    isDemo,
    expiresAt,

    examId: exam._id,
    passageId: passage._id,

    originalText: passage.text,
    typedText: "",

    startedAt,
    status: "STARTED",
  });

  if (guestAccessToken) {
    res.cookie(`typing_guest_${attempt.id}`, guestAccessToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: expiresAt,
      path: "/",
    });
  }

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

  const defaultMetricType =
    data.examType === "HYBRID"
      ? "WPM_AND_CPM"
      : data.examType === "CHARACTER"
        ? "CPM"
        : "WPM";

  const storedAnalytics = data.analytics ?? {};

  const analytics = {
    ...storedAnalytics,
    metricType: storedAnalytics.available
      ? (storedAnalytics.metricType ?? defaultMetricType)
      : defaultMetricType,
    available: storedAnalytics.available ?? false,
    intervalSeconds: storedAnalytics.intervalSeconds ?? 60,
    speedTimeline: storedAnalytics.speedTimeline ?? [],
  };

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

    coreResult: data.coreResult ?? null,
    examResult,
    analytics,

    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

const COMPACT_RESULT_PROJECTION = [
  "_id",
  "attemptId",
  "examId",
  "passageId",
  "examType",
  "language",
  "elapsedSeconds",
  "qualified",
  "officialCalculationAvailable",
  "officialCalculationReason",
  "createdAt",
  "officialResult.examCode",
  "officialResult.engineId",
  "officialResult.assessmentType",
  "officialResult.calculationAvailable",
  "officialResult.marks",
  "officialResult.speed",
  "officialResult.errors",
  "officialResult.qualification",
  "officialResult.verification",
  "officialResult.test",
  "coreResult.word.expectedWords",
  "coreResult.word.typedWords",
  "coreResult.word.correctWords",
  "coreResult.word.incorrectWords",
  "coreResult.word.missingWords",
  "coreResult.word.extraWords",
  "coreResult.word.accuracy",
  "coreResult.word.grossWpm",
  "coreResult.word.correctWpm",
  "coreResult.character.expectedCharacters",
  "coreResult.character.typedCharacters",
  "coreResult.character.correctCharacters",
  "coreResult.character.incorrectCharacters",
  "coreResult.character.missingCharacters",
  "coreResult.character.extraCharacters",
  "coreResult.character.accuracy",
  "coreResult.character.grossCpm",
  "coreResult.character.correctCpm",
  "coreResult.hybrid.word.expectedWords",
  "coreResult.hybrid.word.typedWords",
  "coreResult.hybrid.word.correctWords",
  "coreResult.hybrid.word.incorrectWords",
  "coreResult.hybrid.word.missingWords",
  "coreResult.hybrid.word.extraWords",
  "coreResult.hybrid.word.accuracy",
  "coreResult.hybrid.word.grossWpm",
  "coreResult.hybrid.word.correctWpm",
  "coreResult.hybrid.character.expectedCharacters",
  "coreResult.hybrid.character.typedCharacters",
  "coreResult.hybrid.character.correctCharacters",
  "coreResult.hybrid.character.incorrectCharacters",
  "coreResult.hybrid.character.missingCharacters",
  "coreResult.hybrid.character.extraCharacters",
  "coreResult.hybrid.character.accuracy",
  "coreResult.hybrid.character.grossCpm",
  "coreResult.hybrid.character.correctCpm",
].join(" ");

const RESULT_SUMMARY_PROJECTION = [
  "_id",
  "attemptId",
  "examId",
  "passageId",
  "examType",
  "language",
  "elapsedSeconds",
  "qualified",
  "officialCalculationAvailable",
  "officialCalculationReason",
  "createdAt",
  "officialResult.examCode",
  "officialResult.engineId",
  "officialResult.exam",
  "officialResult.assessmentType",
  "officialResult.marks",
  "officialResult.speed",
  "officialResult.errors.count",
  "officialResult.errors.allowedCount",
  "officialResult.errors.percentage",
  "officialResult.errors.allowedPercentage",
  "officialResult.errors.passed",
  "officialResult.qualification",
  "officialResult.verification",
  "officialResult.test",
  "coreResult.word.expectedWords",
  "coreResult.word.typedWords",
  "coreResult.word.correctWords",
  "coreResult.word.incorrectWords",
  "coreResult.word.missingWords",
  "coreResult.word.extraWords",
  "coreResult.word.accuracy",
  "coreResult.word.grossWpm",
  "coreResult.word.correctWpm",
  "coreResult.character.expectedCharacters",
  "coreResult.character.typedCharacters",
  "coreResult.character.correctCharacters",
  "coreResult.character.incorrectCharacters",
  "coreResult.character.missingCharacters",
  "coreResult.character.extraCharacters",
  "coreResult.character.accuracy",
  "coreResult.character.grossCpm",
  "coreResult.character.correctCpm",
  "coreResult.hybrid.word.expectedWords",
  "coreResult.hybrid.word.typedWords",
  "coreResult.hybrid.word.correctWords",
  "coreResult.hybrid.word.incorrectWords",
  "coreResult.hybrid.word.missingWords",
  "coreResult.hybrid.word.extraWords",
  "coreResult.hybrid.word.accuracy",
  "coreResult.hybrid.word.grossWpm",
  "coreResult.hybrid.word.correctWpm",
  "coreResult.hybrid.character.expectedCharacters",
  "coreResult.hybrid.character.typedCharacters",
  "coreResult.hybrid.character.correctCharacters",
  "coreResult.hybrid.character.incorrectCharacters",
  "coreResult.hybrid.character.missingCharacters",
  "coreResult.hybrid.character.extraCharacters",
  "coreResult.hybrid.character.accuracy",
  "coreResult.hybrid.character.grossCpm",
  "coreResult.hybrid.character.correctCpm",
].join(" ");

function getCoreParts(coreResult = {}) {
  const hybrid = coreResult.hybrid ?? {};

  return {
    word: coreResult.word ?? hybrid.word ?? null,
    character: coreResult.character ?? hybrid.character ?? null,
  };
}

function getCompactCoreMetrics(coreResult, examType) {
  const { word, character } = getCoreParts(coreResult);
  const metrics = {};

  if ((examType === "WORD" || examType === "HYBRID") && word) {
    metrics.word = {
      expectedWords: word.expectedWords,
      typedWords: word.typedWords,
      correctWords: word.correctWords,
      incorrectWords: word.incorrectWords,
      missingWords: word.missingWords,
      extraWords: word.extraWords,
      accuracy: word.accuracy,
      grossWpm: word.grossWpm,
      correctWpm: word.correctWpm,
    };
  }

  if ((examType === "CHARACTER" || examType === "HYBRID") && character) {
    metrics.character = {
      expectedCharacters: character.expectedCharacters,
      typedCharacters: character.typedCharacters,
      correctCharacters: character.correctCharacters,
      incorrectCharacters: character.incorrectCharacters,
      missingCharacters: character.missingCharacters,
      extraCharacters: character.extraCharacters,
      accuracy: character.accuracy,
      grossCpm: character.grossCpm,
      correctCpm: character.correctCpm,
    };
  }

  return metrics;
}

function getCoreCountSummary(coreResult, examType) {
  const { word, character } = getCoreParts(coreResult);

  const words =
    word && examType !== "CHARACTER"
      ? {
          expected: word.expectedWords ?? 0,
          typed: word.typedWords ?? 0,
          correct: word.correctWords ?? 0,
          incorrect: word.incorrectWords ?? 0,
          missing: word.missingWords ?? 0,
          extra: word.extraWords ?? 0,
        }
      : null;

  const characters =
    character && examType !== "WORD"
      ? {
          expected: character.expectedCharacters ?? 0,
          typed: character.typedCharacters ?? 0,
          correct: character.correctCharacters ?? 0,
          incorrect: character.incorrectCharacters ?? 0,
          missing: character.missingCharacters ?? 0,
          extra: character.extraCharacters ?? 0,
        }
      : null;

  const categories = ["incorrect", "missing", "extra"];

  const errors = Object.fromEntries(
    categories.map((category) => {
      const wordCount = words?.[category] ?? 0;
      const characterCount = characters?.[category] ?? 0;

      return [
        category,
        {
          words: wordCount,
          characters: characterCount,
          total: wordCount + characterCount,
        },
      ];
    }),
  );

  return { words, characters, errors };
}

export function serializeCompactTypingResult(result, exam, passage, attempt) {
  if (!result) return null;

  const data = result.toObject ? result.toObject() : result;
  const official = data.officialResult ?? {};
  const qualification = official.qualification ?? {};

  const marksSystem = ["MARKS_ONLY", "MARKS_AND_SPEED"].includes(
    official.assessmentType,
  );

  const response = {
    attemptId: data.attemptId ?? attempt?._id,
    resultId: data._id ?? null,

    exam: {
      id: exam?._id ?? data.examId,
      name: exam?.name ?? official.exam ?? null,
      code: exam?.code ?? official.examCode ?? official.engineId ?? null,
      type: data.examType,
    },

    passage: {
      id: data.passageId ?? attempt?.passageId,
      title: passage?.title ?? null,
      language: passage?.language ?? data.language ?? null,
    },

    submittedAt: attempt?.submittedAt ?? data.createdAt ?? null,
    elapsedSeconds: data.elapsedSeconds,

    qualification: {
      passed: qualification.passed ?? data.qualified ?? null,
      status: qualification.status ?? null,
      reasons: qualification.reasons ?? [],

      criteria: {
        speed: official.speed ?? null,

        errors: official.errors
          ? {
              count: official.errors.count,
              allowedCount: official.errors.allowedCount,
              percentage: official.errors.percentage,
              allowedPercentage: official.errors.allowedPercentage,
              passed: official.errors.passed,
            }
          : null,
      },
    },

    coreMetrics: getCompactCoreMetrics(data.coreResult, data.examType),
    summary: getCoreCountSummary(data.coreResult, data.examType),

    verification: {
      officialCalculationAvailable:
        data.officialCalculationAvailable ??
        official.verification?.officialCalculationAvailable ??
        false,

      reason:
        data.officialCalculationReason ?? official.verification?.reason ?? null,
    },
  };

  if (marksSystem && official.marks) {
    response.marks = official.marks;

    response.qualification.criteria.marks = {
      minimumPassingMarks: official.marks.minimumPassingMarks ?? null,
      passed: official.marks.passed ?? null,
    };
  }

  return response;
}

const ANALYTICS_RESULT_PROJECTION = [
  "_id",
  "attemptId",
  "examId",
  "examType",
  "language",
  "elapsedSeconds",
  "analytics",
  "coreResult.word.expectedWords",
  "coreResult.word.typedWords",
  "coreResult.word.correctWords",
  "coreResult.word.incorrectWords",
  "coreResult.word.missingWords",
  "coreResult.word.extraWords",
  "coreResult.word.accuracy",
  "coreResult.word.grossWpm",
  "coreResult.word.correctWpm",
  "coreResult.character.expectedCharacters",
  "coreResult.character.typedCharacters",
  "coreResult.character.correctCharacters",
  "coreResult.character.incorrectCharacters",
  "coreResult.character.missingCharacters",
  "coreResult.character.extraCharacters",
  "coreResult.character.accuracy",
  "coreResult.character.grossCpm",
  "coreResult.character.correctCpm",
  "coreResult.hybrid.word.expectedWords",
  "coreResult.hybrid.word.typedWords",
  "coreResult.hybrid.word.correctWords",
  "coreResult.hybrid.word.incorrectWords",
  "coreResult.hybrid.word.missingWords",
  "coreResult.hybrid.word.extraWords",
  "coreResult.hybrid.word.accuracy",
  "coreResult.hybrid.word.grossWpm",
  "coreResult.hybrid.word.correctWpm",
  "coreResult.hybrid.character.expectedCharacters",
  "coreResult.hybrid.character.typedCharacters",
  "coreResult.hybrid.character.correctCharacters",
  "coreResult.hybrid.character.incorrectCharacters",
  "coreResult.hybrid.character.missingCharacters",
  "coreResult.hybrid.character.extraCharacters",
  "coreResult.hybrid.character.accuracy",
  "coreResult.hybrid.character.grossCpm",
  "coreResult.hybrid.character.correctCpm",
].join(" ");

export function buildTypingAnalyticsResponse(data) {
  const metrics = getCompactCoreMetrics(data.coreResult, data.examType);
  const summary = getCoreCountSummary(data.coreResult, data.examType);
  const persisted = data.analytics ?? {};
  const speedTimeline = persisted.speedTimeline ?? [];

  const wordSpeeds = speedTimeline
    .map((point) => point.grossWpm ?? point.correctWpm)
    .filter(Number.isFinite);

  const characterSpeeds = speedTimeline
    .map((point) => point.grossCpm ?? point.correctCpm)
    .filter(Number.isFinite);

  const lowest = (speeds) => (speeds.length ? Math.min(...speeds) : null);

  const fastestPoint = speedTimeline.reduce((best, point) => {
    const speed =
      point.grossWpm ?? point.grossCpm ?? point.correctWpm ?? point.correctCpm;

    const bestSpeed =
      best?.grossWpm ?? best?.grossCpm ?? best?.correctWpm ?? best?.correctCpm;

    return Number.isFinite(speed) && (!best || speed > bestSpeed)
      ? point
      : best;
  }, null);

  const slowestPoint = speedTimeline.reduce((slowest, point) => {
    const speed =
      point.grossWpm ?? point.grossCpm ?? point.correctWpm ?? point.correctCpm;

    const slowestSpeed =
      slowest?.grossWpm ??
      slowest?.grossCpm ??
      slowest?.correctWpm ??
      slowest?.correctCpm;

    return Number.isFinite(speed) && (!slowest || speed < slowestSpeed)
      ? point
      : slowest;
  }, null);

  const firstAccuracy =
    speedTimeline[0]?.wordAccuracy ??
    speedTimeline[0]?.characterAccuracy ??
    speedTimeline[0]?.accuracy;

  const lastAccuracy =
    speedTimeline.at(-1)?.wordAccuracy ??
    speedTimeline.at(-1)?.characterAccuracy ??
    speedTimeline.at(-1)?.accuracy;

  const accuracyTrend =
    Number.isFinite(firstAccuracy) && Number.isFinite(lastAccuracy)
      ? lastAccuracy > firstAccuracy
        ? "IMPROVING"
        : lastAccuracy < firstAccuracy
          ? "DECLINING"
          : "STEADY"
      : null;

  const analytics = {
    ...persisted,
    lowestWpm: data.examType !== "CHARACTER" ? lowest(wordSpeeds) : undefined,
    lowestCpm: data.examType !== "WORD" ? lowest(characterSpeeds) : undefined,
  };

  if (data.examType === "CHARACTER") delete analytics.lowestWpm;
  if (data.examType === "WORD") delete analytics.lowestCpm;

  const isCharacter = data.examType === "CHARACTER";
  const isHybrid = data.examType === "HYBRID";

  const speedUnit = isHybrid ? "WPM_AND_CPM" : isCharacter ? "CPM" : "WPM";

  const timeline = speedTimeline.map((point) => {
    const speed = isCharacter
      ? (point.correctCpm ?? point.grossCpm ?? null)
      : (point.correctWpm ?? point.grossWpm ?? null);

    const accuracy = isCharacter
      ? (point.characterAccuracy ?? point.accuracy ?? null)
      : (point.wordAccuracy ?? point.accuracy ?? null);

    return {
      interval: point.interval ?? point.minute ?? null,
      startSeconds: point.startSeconds ?? null,
      endSeconds: point.endSeconds ?? null,
      speed,
      accuracy,
      characterSpeed: point.correctCpm ?? point.grossCpm ?? null,
      characterAccuracy: point.characterAccuracy ?? null,
      typedWords: point.typedWords ?? null,
      correctWords: point.correctWords ?? null,
      incorrectWords: point.incorrectWords ?? null,
      typedCharacters: point.typedCharacters ?? null,
      correctCharacters: point.correctCharacters ?? null,
      incorrectCharacters: point.incorrectCharacters ?? null,
    };
  });

  const errorCounts = summary.errors ?? {};

  const totalErrors = Object.values(errorCounts).reduce(
    (total, item) => total + (Number(item?.total) || 0),
    0,
  );

  const correctCount = isCharacter
    ? (summary.characters?.correct ?? 0)
    : (summary.words?.correct ?? 0);

  const incorrectCount = isCharacter
    ? (summary.characters?.incorrect ?? 0)
    : (summary.words?.incorrect ?? 0);

  const missingCount = isCharacter
    ? (summary.characters?.missing ?? 0)
    : (summary.words?.missing ?? 0);

  const extraCount = isCharacter
    ? (summary.characters?.extra ?? 0)
    : (summary.words?.extra ?? 0);

  const charts = {
    speedTrend: {
      available: timeline.some((point) => Number.isFinite(point.speed)),
      unit: speedUnit,
      data: timeline.map(({ interval, speed, characterSpeed }) => ({
        interval,
        speed,
        ...(isHybrid ? { characterSpeed } : {}),
      })),
    },

    accuracyTrend: {
      available: timeline.some((point) => Number.isFinite(point.accuracy)),
      unit: "PERCENT",
      data: timeline.map(({ interval, accuracy, characterAccuracy }) => ({
        interval,
        accuracy,
        ...(isHybrid ? { characterAccuracy } : {}),
      })),
    },

    typingVolume: {
      available: timeline.length > 0,
      data: timeline.map((point) => ({
        interval: point.interval,
        typedWords: point.typedWords,
        typedCharacters: point.typedCharacters,
      })),
    },

    correctVsIncorrect: {
      available: timeline.length > 0,
      data: timeline.map((point) => ({
        interval: point.interval,
        correct: isCharacter ? point.correctCharacters : point.correctWords,
        incorrect: isCharacter
          ? point.incorrectCharacters
          : point.incorrectWords,

        ...(isHybrid
          ? {
              correctCharacters: point.correctCharacters,
              incorrectCharacters: point.incorrectCharacters,
            }
          : {}),
      })),
    },

    errorBreakdown: {
      available: true,

      data: [
        {
          type: "incorrect",
          count: incorrectCount,
          ...(isHybrid
            ? {
                wordCount: summary.words?.incorrect ?? 0,
                characterCount: summary.characters?.incorrect ?? 0,
              }
            : {}),
        },
        {
          type: "missing",
          count: missingCount,
          ...(isHybrid
            ? {
                wordCount: summary.words?.missing ?? 0,
                characterCount: summary.characters?.missing ?? 0,
              }
            : {}),
        },
        {
          type: "extra",
          count: extraCount,
          ...(isHybrid
            ? {
                wordCount: summary.words?.extra ?? 0,
                characterCount: summary.characters?.extra ?? 0,
              }
            : {}),
        },
      ],

      total: totalErrors,
    },

    accuracyBreakdown: {
      available: true,

      data: [
        { type: "correct", count: correctCount },
        { type: "incorrect", count: incorrectCount },
        { type: "missing", count: missingCount },
        { type: "extra", count: extraCount },
      ],

      ...(isHybrid
        ? {
            word: {
              correct: summary.words?.correct ?? 0,
              incorrect: summary.words?.incorrect ?? 0,
              missing: summary.words?.missing ?? 0,
              extra: summary.words?.extra ?? 0,
            },

            character: {
              correct: summary.characters?.correct ?? 0,
              incorrect: summary.characters?.incorrect ?? 0,
              missing: summary.characters?.missing ?? 0,
              extra: summary.characters?.extra ?? 0,
            },
          }
        : {}),
    },

    speedDistribution: {
      available: timeline.some((point) => Number.isFinite(point.speed)),
      unit: speedUnit,

      data: timeline
        .filter((point) => Number.isFinite(point.speed))
        .map((point) => ({
          interval: point.interval,
          speed: point.speed,
          ...(isHybrid ? { characterSpeed: point.characterSpeed } : {}),
        })),
    },

    intervalPerformance: {
      available: timeline.length > 0,

      data: timeline.map((point) => ({
        interval: point.interval,
        startSeconds: point.startSeconds,
        endSeconds: point.endSeconds,
        speed: point.speed,
        accuracy: point.accuracy,

        correct: isCharacter ? point.correctCharacters : point.correctWords,

        incorrect: isCharacter
          ? point.incorrectCharacters
          : point.incorrectWords,

        ...(isHybrid
          ? {
              characterSpeed: point.characterSpeed,
              characterAccuracy: point.characterAccuracy,
              correctCharacters: point.correctCharacters,
              incorrectCharacters: point.incorrectCharacters,
            }
          : {}),
      })),
    },

    speedSummary: {
      available: timeline.some((point) => Number.isFinite(point.speed)),
      unit: speedUnit,

      average: isCharacter
        ? (analytics.averageCpm ?? null)
        : (analytics.averageWpm ?? null),

      highest: isCharacter
        ? (analytics.highestCpm ?? null)
        : (analytics.highestWpm ?? null),

      lowest: isCharacter
        ? (analytics.lowestCpm ?? null)
        : (analytics.lowestWpm ?? null),

      ...(isHybrid
        ? {
            character: {
              unit: "CPM",
              average: analytics.averageCpm ?? null,
              highest: analytics.highestCpm ?? null,
              lowest: analytics.lowestCpm ?? null,
            },
          }
        : {}),
    },
  };

  return {
    attemptId: data.attemptId,
    resultId: data._id,
    examId: data.examId,
    examType: data.examType,
    elapsedSeconds: data.elapsedSeconds,
    coreMetrics: metrics,
    summary,
    analytics,
    charts,

    insights: {
      fastestInterval: fastestPoint?.interval ?? null,
      slowestInterval: slowestPoint?.interval ?? null,
      accuracyTrend,
    },
  };
}

function detailMapExpression(paths, unit, type) {
  const contentKey = unit === "WORD" ? "word" : "character";

  const expected =
    type === "incorrect"
      ? "$$item.expected"
      : type === "missing"
        ? { $ifNull: [`$$item.${contentKey}`, null] }
        : null;

  const typed =
    type === "incorrect"
      ? "$$item.typed"
      : type === "extra"
        ? { $ifNull: [`$$item.${contentKey}`, null] }
        : null;

  return {
    $map: {
      input: paths.reduceRight(
        (fallback, path) => ({ $ifNull: [`$${path}`, fallback] }),
        [],
      ),

      as: "item",

      in: {
        unit: { $literal: unit },
        type: { $literal: type },
        index: "$$item.index",
        expected,
        typed,
        expectedPosition: "$$item.expectedPosition",
        typedPosition: "$$item.typedPosition",
      },
    },
  };
}

export function buildResultDetailsPipeline({
  attemptId,
  userId,
  isDemo = false,
  type,
  skip,
  limit,
}) {
  const wordPaths = [
    `coreResult.word.errors.${type}`,
    `coreResult.hybrid.word.errors.${type}`,
  ];

  const characterPaths = [
    `coreResult.character.errors.${type}`,
    `coreResult.hybrid.character.errors.${type}`,
  ];

  return [
    {
      $match: {
        attemptId,
        userId,
        isDemo,
        ...(isDemo ? { expiresAt: { $gt: new Date() } } : {}),
      },
    },

    {
      $project: {
        _id: 1,
        attemptId: 1,
        examType: 1,

        records: {
          $concatArrays: [
            detailMapExpression(wordPaths, "WORD", type),
            detailMapExpression(characterPaths, "CHARACTER", type),
          ],
        },
      },
    },

    {
      $project: {
        _id: 1,
        attemptId: 1,
        examType: 1,
        total: { $size: "$records" },
        records: { $slice: ["$records", skip, limit] },
      },
    },

    { $limit: 1 },
  ];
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

function metricOrZero(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function buildStoredCoreResult(coreResult = {}) {
  const word = coreResult.word ?? coreResult.hybrid?.word ?? null;
  const character =
    coreResult.character ?? coreResult.hybrid?.character ?? null;

  return {
    word: word
      ? {
          expectedWords: metricOrZero(word.expectedWords),
          typedWords: metricOrZero(word.typedWords),
          correctWords: metricOrZero(word.correctWords),
          incorrectWords: metricOrZero(word.incorrectWords),
          missingWords: metricOrZero(word.missingWords),
          extraWords: metricOrZero(word.extraWords),
          accuracy: metricOrZero(word.accuracy),
          grossWpm: metricOrZero(word.grossWpm),
          correctWpm: metricOrZero(word.correctWpm),
          elapsedSeconds: metricOrZero(word.elapsedSeconds),
        }
      : null,
    character: character
      ? {
          expectedCharacters: metricOrZero(
            character.textMetrics?.expectedCharacters ??
              character.expectedCharacters,
          ),
          typedCharacters: metricOrZero(
            character.textMetrics?.typedCharacters ?? character.typedCharacters,
          ),
          correctCharacters: metricOrZero(
            character.textMetrics?.correctCharacters ??
              character.correctCharacters,
          ),
          incorrectCharacters: metricOrZero(
            character.textMetrics?.incorrectCharacters ??
              character.incorrectCharacters,
          ),
          missingCharacters: metricOrZero(
            character.textMetrics?.missingCharacters ??
              character.missingCharacters,
          ),
          extraCharacters: metricOrZero(
            character.textMetrics?.extraCharacters ?? character.extraCharacters,
          ),
          accuracy: metricOrZero(
            character.accuracyMetrics?.expectedCharacterAccuracy ??
              character.accuracy,
          ),
          grossCpm: metricOrZero(
            character.speedMetrics?.grossCpm ?? character.grossCpm,
          ),
          correctCpm: metricOrZero(
            character.speedMetrics?.correctCpm ?? character.correctCpm,
          ),
          elapsedSeconds: metricOrZero(
            character.timeMetrics?.elapsedSeconds ?? character.elapsedSeconds,
          ),
        }
      : null,
  };
}

/**
 * Convert frontend performance snapshots into the format
 * expected by the core engines.
 *
 * Frontend:
 * {
 *   elapsedMs: 60000,
 *   typedText: "..."
 * }
 *
 * Core engine:
 * {
 *   elapsedSeconds: 60,
 *   typedText: "..."
 * }
 */
export function finalizePerformanceTimeline(
  performanceTimeline,
  finalTypedText,
  elapsedSeconds,
) {
  if (performanceTimeline === undefined) return null;

  if (!Array.isArray(performanceTimeline)) {
    throw new TypeError("Performance timeline must be an array.");
  }

  const timeline = performanceTimeline.map((snapshot) => {
    const snapshotElapsedSeconds =
      snapshot.elapsedSeconds ??
      (Number.isFinite(snapshot.elapsedMs) ? snapshot.elapsedMs / 1000 : null);

    if (
      !Number.isFinite(snapshotElapsedSeconds) ||
      snapshotElapsedSeconds < 0
    ) {
      throw new RangeError("Invalid performance timeline timestamp.");
    }

    if (snapshotElapsedSeconds > elapsedSeconds) {
      throw new RangeError(
        "Performance timeline exceeds the attempt duration.",
      );
    }

    if (typeof snapshot.typedText !== "string") {
      throw new TypeError(
        "Every performance timeline snapshot must contain typedText.",
      );
    }

    return {
      elapsedSeconds: snapshotElapsedSeconds,
      typedText: snapshot.typedText,
    };
  });

  timeline.sort((a, b) => a.elapsedSeconds - b.elapsedSeconds);

  for (let index = 1; index < timeline.length; index += 1) {
    if (timeline[index].elapsedSeconds === timeline[index - 1].elapsedSeconds) {
      throw new RangeError(
        "Performance timeline contains duplicate timestamps.",
      );
    }
  }

  const finalSnapshot = {
    elapsedSeconds,
    typedText: finalTypedText,
  };

  const lastSnapshot = timeline.at(-1);

  if (lastSnapshot?.elapsedSeconds === elapsedSeconds) {
    timeline[timeline.length - 1] = finalSnapshot;
  } else {
    timeline.push(finalSnapshot);
  }

  return timeline;
}

/**
 * Get the attempt duration reported by the frontend's cumulative timeline or
 * editing events. Either array may be omitted by older clients.
 */
function getFrontendElapsedSeconds(performanceTimeline, inputEvents) {
  let latestElapsedSeconds = null;

  function includeElapsed(value) {
    if (
      Number.isFinite(value) &&
      value >= 0 &&
      (latestElapsedSeconds === null || value > latestElapsedSeconds)
    ) {
      latestElapsedSeconds = value;
    }
  }

  if (Array.isArray(performanceTimeline)) {
    for (const snapshot of performanceTimeline) {
      const elapsedSeconds =
        snapshot?.elapsedSeconds ??
        (Number.isFinite(snapshot?.elapsedMs)
          ? snapshot.elapsedMs / 1000
          : null);

      includeElapsed(elapsedSeconds);
    }
  }

  if (Array.isArray(inputEvents)) {
    for (const event of inputEvents) {
      const elapsedSeconds =
        event?.elapsedSeconds ??
        (Number.isFinite(event?.elapsedMs) ? event.elapsedMs / 1000 : null);

      includeElapsed(elapsedSeconds);
    }
  }

  return latestElapsedSeconds;
}

/**
 * Map core word and character timelines into the existing
 * TypingResult analytics structure.
 *
 * This preserves your existing analytics storage structure.
 */
function buildTypingAnalytics(coreResult, examType) {
  const wordTimeline = coreResult.word?.performanceTimeline ?? [];
  const characterTimeline = coreResult.character?.performanceTimeline ?? [];

  const wordSummary = coreResult.word?.performanceSummary;
  const characterSummary = coreResult.character?.performanceSummary;

  const pointCount = Math.max(wordTimeline.length, characterTimeline.length);

  const metricType =
    examType === "HYBRID"
      ? "WPM_AND_CPM"
      : examType === "CHARACTER"
        ? "CPM"
        : "WPM";

  if (!pointCount) {
    return {
      available: false,
      intervalSeconds: 60,
      metricType,
      speedTimeline: [],
    };
  }

  const speedTimeline = Array.from({ length: pointCount }, (_, index) => {
    const word = wordTimeline[index];
    const character = characterTimeline[index];

    return {
      minute: index + 1,
      interval: index + 1,

      startSeconds: word?.startSeconds ?? character?.startSeconds ?? 0,

      endSeconds: word?.endSeconds ?? character?.endSeconds ?? 0,

      intervalSeconds: word?.intervalSeconds ?? character?.intervalSeconds ?? 0,

      typedWords: word?.typedWords,
      correctWords: word?.correctWords,
      incorrectWords: word?.incorrectWords,
      grossWpm: word?.grossWpm,
      correctWpm: word?.correctWpm,
      wordAccuracy: word?.accuracy,

      typedCharacters: character?.typedCharacters,
      correctCharacters: character?.correctCharacters,
      incorrectCharacters: character?.incorrectCharacters,
      grossCpm: character?.grossCpm,
      correctCpm: character?.correctCpm,
      characterAccuracy: character?.accuracy,

      accuracy:
        examType === "WORD"
          ? word?.accuracy
          : examType === "CHARACTER"
            ? character?.accuracy
            : undefined,
    };
  });

  const analytics = {
    available: true,
    intervalSeconds: 60,
    metricType,
    speedTimeline,
  };

  if (examType !== "CHARACTER") {
    analytics.highestWpm = wordSummary?.highestWpm ?? null;
    analytics.averageWpm = wordSummary?.averageWpm ?? null;
    analytics.averageWordAccuracy = wordSummary?.averageAccuracy ?? null;
  }

  if (examType !== "WORD") {
    analytics.highestCpm = characterSummary?.highestCpm ?? null;
    analytics.averageCpm = characterSummary?.averageCpm ?? null;

    analytics.averageCharacterAccuracy =
      characterSummary?.averageAccuracy ?? null;
  }

  if (examType !== "HYBRID") {
    analytics.averageAccuracy =
      examType === "WORD"
        ? (wordSummary?.averageAccuracy ?? null)
        : (characterSummary?.averageAccuracy ?? null);
  }

  return analytics;
}

/**
 * =========================================================
 * SUBMIT ATTEMPT
 * =========================================================
 */

export async function submitAttempt(req, res) {
  // --------------------------------------------------
  // FRONTEND SUBMISSION INPUT
  // --------------------------------------------------

  const { typedText, submissionId, performanceTimeline, inputEvents } =
    req.validatedBody;

  const authenticatedUserId = req.user ? userId(req) : null;

  // --------------------------------------------------
  // FIND ATTEMPT
  // --------------------------------------------------

  const attempt = req.typingAttempt;

  if (!attempt) {
    return fail(res, 404, "Attempt not found");
  }

  const passage = await TypingPassage.findOne({
    _id: attempt.passageId,
    examId: attempt.examId,
  })
    .select("title language")
    .lean();

  if (!passage) {
    return fail(res, 404, "Passage not found");
  }

  const isDemo = attempt.isDemo === true;

  // --------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------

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
      isDemo,
      userId: isDemo ? null : authenticatedUserId,
    });

    if (existingResult) {
      const officialResult = existingResult.officialResult ?? {};

      return ok(res, {
        result: {
          id: existingResult._id,
          attemptId: existingResult.attemptId,
          status: attempt.status,
          submittedAt: attempt.submittedAt ?? null,
          elapsedSeconds: existingResult.elapsedSeconds,
          examType: existingResult.examType,
          language: existingResult.language,
          assessmentType: officialResult.assessmentType ?? null,
          marks: officialResult.marks ?? null,
          speed: officialResult.speed ?? null,
          qualification: officialResult.qualification ?? null,

          verification: officialResult.verification ?? {
            officialCalculationAvailable:
              existingResult.officialCalculationAvailable ?? false,
            reason: existingResult.officialCalculationReason ?? null,
          },
        },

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

  const serverElapsed = Math.max(
    0.001,
    Math.min((nowMs - startedAtMs) / 1000, durationSeconds),
  );

  // Prefer frontend elapsed time when it is present. The payload may contain
  // either the cumulative performance snapshots or the input event list.
  const frontendElapsed = getFrontendElapsedSeconds(
    performanceTimeline,
    inputEvents,
  );
  const elapsed = Math.max(
    0.001,
    Math.min(frontendElapsed ?? serverElapsed, durationSeconds),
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
  // PERFORMANCE TIMELINE CONVERSION
  // --------------------------------------------------

  let finalizedPerformanceTimeline;

  try {
    finalizedPerformanceTimeline = finalizePerformanceTimeline(
      performanceTimeline,
      finalTypedText,
      elapsed,
    );
  } catch (error) {
    return fail(res, 400, error.message || "Invalid performance timeline.");
  }

  // --------------------------------------------------
  // INPUT EVENTS
  // --------------------------------------------------

  // Preserve the original frontend event structure.
  // Event validation and event-based analytics are handled
  // by your validation layer and core engines respectively.

  const finalizedInputEvents = Array.isArray(inputEvents) ? inputEvents : [];

  // --------------------------------------------------
  // MINIMUM TYPING REQUIREMENT
  // --------------------------------------------------

  if (!isDemo) {
    let requiredUnits = 0;
    let typedUnits = 0;

    if (exam.examType === "WORD" || exam.examType === "HYBRID") {
      requiredUnits = String(attempt.originalText || "")
        .trim()
        .split(/\s+/u)
        .filter(Boolean).length;

      typedUnits = finalTypedText.trim().split(/\s+/u).filter(Boolean).length;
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
  // SAFE USER CONTEXT
  // --------------------------------------------------

  let user = null;

  if (!isDemo) {
    if (!authenticatedUserId) {
      return fail(res, 401, "Authentication required.");
    }

    const profile = await User.findById(authenticatedUserId)
      .select(
        "_id name email emailVerified avatarUrl role status categoryGroup lastLoginAt createdAt updatedAt",
      )
      .lean();

    if (!profile) {
      return fail(res, 404, "User not found.");
    }

    user = buildCalculationUser({
      isDemo: false,
      profile,
      categorySnapshot: attempt.categoryGroup,
    });
  }

  // --------------------------------------------------
  // PART 1: CORE RESULT
  // --------------------------------------------------

  const core = calculateCoreResultByType({
    examCode,
    examType: exam.examType,
    language: exam.language,

    expectedText: attempt.originalText,
    typedText: finalTypedText,

    elapsedSeconds: elapsed,

    // Normalized cumulative snapshots.
    performanceTimeline: finalizedPerformanceTimeline,

    // Original frontend editing-event data.
    inputEvents: finalizedInputEvents,
  });

  if (!core) {
    return fail(res, 500, "Core typing calculation failed.");
  }

  // --------------------------------------------------
  // PART 2: EXAM-SPECIFIC RESULT
  // --------------------------------------------------

  const rawExamResult = calculateExamResult({
    examCode,
    coreResult: core,
    user,
  });

  if (!isDemo && rawExamResult?.test?.categoryGroup) {
    attempt.categoryGroup = rawExamResult.test.categoryGroup;
    await attempt.save();
  }

  // --------------------------------------------------
  // STANDARDIZE EXAM RESULT
  // --------------------------------------------------

  function normalizeExamResult(raw, coreResult) {
    if (!raw) {
      return {
        examCode,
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

    const calculationAvailable =
      raw.calculationAvailable ??
      raw.calculation?.applicationCalculationAvailable ??
      raw.marks?.calculationAvailable ??
      true;

    // MARKS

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

    // SPEED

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

    // EXAM-SPECIFIC ERROR ASSESSMENT

    const errors =
      assessmentType === "QUALIFYING_ONLY" ? (raw.errors ?? null) : null;

    // QUALIFICATION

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

    const normalized = {
      examCode: raw.examCode ?? raw.engineId ?? examCode,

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

    if (errors !== null) {
      normalized.errors = errors;
    }

    if (raw.test !== undefined) {
      normalized.test = raw.test;
    }

    if (raw.officialSource !== undefined) {
      normalized.officialSource = raw.officialSource;
    }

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
  // PART 3: BUILD ANALYTICS
  // --------------------------------------------------

  const analytics = buildTypingAnalytics(core, exam.examType);
  const expiresAt = isDemo ? demoResultExpiry() : null;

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
  }

  if (isDemo) {
    attempt.expiresAt = expiresAt;
  }

  if (!recoveringSubmittedAttempt || isDemo) {
    await attempt.save();
  }

  // --------------------------------------------------
  // EXTEND GUEST COOKIE RETENTION
  // --------------------------------------------------

  if (isDemo && !attempt.userId) {
    const cookieName = `typing_guest_${attempt.id}`;
    const guestToken = req.cookies?.[cookieName];

    if (guestToken) {
      res.cookie(cookieName, guestToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        expires: expiresAt,
        path: "/",
      });
    }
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
      expiresAt,

      examType: exam.examType,

      categoryGroup: isDemo
        ? null
        : (rawExamResult?.test?.categoryGroup ?? null),

      language: exam.language,
      elapsedSeconds: elapsed,

      coreResult: buildStoredCoreResult(core),
      officialResult: examResult,
      analytics,

      officialCalculationAvailable:
        examResult.verification.officialCalculationAvailable,

      officialCalculationReason:
        examResult.verification.reason ??
        "Official exam calculation is not verified.",

      marksObtained: examResult.marks?.obtained ?? null,
      maxMarks: examResult.marks?.maximum ?? null,

      finalScore: numberOrNull(
        rawExamResult?.finalScore ?? rawExamResult?.score,
      ),

      qualified: examResult.qualification.passed,

      qualificationReason: examResult.qualification.reasons.join(", ") || null,

      formulaSnapshot: rawExamResult
        ? {
            examCode:
              rawExamResult.examCode ?? rawExamResult.engineId ?? examCode,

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
  // RESPONSE
  // --------------------------------------------------

  const officialResult = result.officialResult ?? {};

  return ok(
    res,
    {
      result: {
        id: result._id,
        attemptId: result.attemptId,
        status: attempt.status,
        submittedAt: attempt.submittedAt ?? null,
        elapsedSeconds: result.elapsedSeconds,
        examType: result.examType,
        language: result.language,
        assessmentType: officialResult.assessmentType ?? null,
        marks: officialResult.marks ?? null,
        speed: officialResult.speed ?? null,
        qualification: officialResult.qualification ?? null,

        verification: officialResult.verification ?? {
          officialCalculationAvailable:
            result.officialCalculationAvailable ?? false,
          reason: result.officialCalculationReason ?? null,
        },
      },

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

export async function getResultSummary(req, res) {
  const attempt = req.typingAttempt;

  if (!attempt) {
    return fail(res, 404, "Result not found.");
  }

  const isDemo = attempt.isDemo === true;

  const result = await TypingResult.findOne({
    attemptId: attempt._id,
    userId: isDemo ? null : userId(req),
    isDemo,
    ...(isDemo ? { expiresAt: { $gt: new Date() } } : {}),
  })
    .select(RESULT_SUMMARY_PROJECTION)
    .lean();

  if (!result) {
    return fail(res, 404, "Result not found.");
  }

  const [exam, passage] = await Promise.all([
    TypingExam.findById(attempt.examId).select("name code").lean(),
    TypingPassage.findById(attempt.passageId).select("title language").lean(),
  ]);

  const summary = serializeCompactTypingResult(result, exam, passage, attempt);

  const official = result.officialResult ?? {};

  summary.attempt = {
    id: attempt.id,
    status: attempt.status,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt ?? null,
  };

  summary.examType = result.examType;
  summary.language = result.language;

  summary.examPolicy = {
    assessmentType: official.assessmentType ?? null,
    speed: official.speed ?? null,
    errors: summary.qualification.criteria.errors,
    marks: official.marks ?? null,
    test: official.test ?? null,
  };

  return ok(res, { result: summary });
}

export async function getStoredResultAnalytics(req, res) {
  const attempt = req.typingAttempt;

  if (!attempt) {
    return fail(res, 404, "Result not found.");
  }

  const isDemo = attempt.isDemo === true;

  const result = await TypingResult.findOne({
    attemptId: attempt._id,
    userId: isDemo ? null : userId(req),
    isDemo,
    ...(isDemo ? { expiresAt: { $gt: new Date() } } : {}),
  })
    .select("_id attemptId analytics")
    .lean();

  if (!result) {
    return fail(res, 404, "Result not found.");
  }

  return ok(res, {
    attemptId: result.attemptId,
    resultId: result._id,
    analytics: result.analytics ?? null,
  });
}

export async function getResultAnalytics(req, res) {
  const attempt = req.typingAttempt;

  if (!attempt) {
    return fail(res, 404, "Result not found.");
  }

  const isDemo = attempt.isDemo === true;

  const result = await TypingResult.findOne({
    attemptId: attempt._id,
    userId: isDemo ? null : userId(req),
    isDemo,
    ...(isDemo ? { expiresAt: { $gt: new Date() } } : {}),
  })
    .select(ANALYTICS_RESULT_PROJECTION)
    .lean();

  if (!result) {
    return fail(res, 404, "Result not found.");
  }

  return ok(res, {
    analytics: buildTypingAnalyticsResponse(result),
  });
}

/**
 * =========================================================
 * GET RESULT DETAILS
 * =========================================================
 */

export async function getResultDetails(req, res) {
  const attempt = req.typingAttempt;

  if (!attempt) {
    return fail(res, 404, "Result not found.");
  }

  const isDemo = attempt.isDemo === true;

  const type = req.validatedQuery?.type ?? "incorrect";

  const page = Math.max(Number.parseInt(req.validatedQuery?.page, 10) || 1, 1);

  const limit = Math.min(
    Math.max(Number.parseInt(req.validatedQuery?.limit, 10) || 20, 1),
    100,
  );

  if (!["incorrect", "missing", "extra"].includes(type)) {
    return fail(res, 400, "Invalid result detail type.");
  }

  const pipeline = buildResultDetailsPipeline({
    attemptId: attempt._id,
    userId: isDemo ? null : userId(req),
    isDemo,
    type,
    skip: (page - 1) * limit,
    limit,
  });

  const [result] = await TypingResult.aggregate(pipeline);

  if (!result) {
    return fail(res, 404, "Result not found.");
  }

  return ok(res, {
    attemptId: attempt._id,
    type,

    pagination: {
      page,
      limit,
      total: result.total,
      totalPages: Math.ceil(result.total / limit),
      hasNextPage: page < Math.ceil(result.total / limit),
    },

    records: result.records,
  });
}

/**
 * =========================================================
 * COMPLETE RESULT VIEW
 * =========================================================
 */

export async function completeResultView(req, res) {
  const attempt = req.typingAttempt;

  if (!attempt) {
    return fail(res, 404, "Result not found.");
  }

  if (attempt.isDemo === true && !attempt.userId) {
    res.clearCookie(`typing_guest_${attempt.id}`, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
  }

  return ok(res, {
    attemptId: attempt._id,
    completed: true,
    isDemo: attempt.isDemo === true,
  });
}

/**
 * =========================================================
 * GET ATTEMPT
 * =========================================================
 */

export async function getAttempt(req, res) {
  const attempt = req.typingAttempt;

  if (!attempt) {
    return fail(res, 404, "Attempt not found");
  }

  const response = attempt.toObject ? attempt.toObject() : { ...attempt };

  delete response.originalText;
  delete response.guestAccessTokenHash;

  return ok(res, response);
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
