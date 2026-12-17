import crypto from "node:crypto";
import mongoose from "mongoose";

import TypingExam from "../models/TypingExam.js";
import TypingPassage from "../models/TypingPassage.js";
import TypingAttempt from "../models/TypingAttempt.js";
import TypingResult from "../models/TypingResult.js";
import WordResult from "../models/WordResult.js";
import CharacterResult from "../models/CharacterResult.js";
import TypingAnalytics from "../models/TypingAnalytics.js";
import ExamSpecification from "../models/ExamSpecification.js";
import User from "../../../models/User.js";
import { hashGuestAccessToken } from "../../../middleware/attemptAccess.js";
import {
  getPagination,
  getPaginationMeta,
  paginate,
} from "../../../utils/pagination.js";

import {
  calculateCoreResultByType,
  calculateExamResult,
  getExamConfig,
} from "../engines/examCalculation.engine.js";
import { resolveLayouts } from "../config/constants.js";

import { fail, ok } from "../utils/http.js";

import { validatePassage } from "../utils/passageValidator.js";

const MAX_CUSTOM_PASSAGES_PER_USER = 50;

// Replace with your own error class if you have one (ApiError, HttpError ...)
class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const getUserId = (req) => req.user?.id ?? req.user?._id;

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;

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

const EXAM_ALL_FIELDS = "-__v";

// List cards: summary specification only (add ?full=true for the whole spec).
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

// Full specification minus internal/admin fields.
const DETAIL_HIDDEN_FIELDS =
  "-_id -__v -status -createdBy -updatedBy -createdAt -updatedAt";

const populateExam = {
  path: "examId",
  select: EXAM_ALL_FIELDS,
  match: { status: "ACTIVE" },
};

const setCacheHeaders = (res) =>
  res.set("Cache-Control", "public, max-age=300, stale-while-revalidate=600");

const shapeResponse = ({ examId: exam, ...specification }) => ({
  exam,
  specification: { ...specification, examId: exam._id },
});

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* GET /exams */
export async function listActiveExams(_req, res) {
  const exams = await TypingExam.find({ status: "ACTIVE" })
    .select(EXAM_ALL_FIELDS)
    .sort({ name: 1 })
    .lean();

  return ok(res, exams);
}

/* GET /exams/:examId */
export async function getExamDetails(req, res) {
  const { examId } = req.params;

  if (!OBJECT_ID_RE.test(examId)) {
    return res
      .status(400)
      .json({ success: false, message: "Invalid exam ID." });
  }

  const exam = await TypingExam.findOne({ _id: examId, status: "ACTIVE" })
    .select(EXAM_ALL_FIELDS)
    .lean();

  if (!exam) {
    return res.status(404).json({ success: false, message: "Exam not found." });
  }

  return ok(res, exam);
}

/* GET /exams/exam-specifications */
export async function getExamSpecifications(req, res, next) {
  try {
    const {
      language,
      examType,
      authority,
      state,
      typingSpeed,
      search,
      scope,
      full,
      page = 1,
      limit = 10,
    } = req.query;

    // Filters on the Exam collection (only fields that exist on TypingExam).
    const examFilter = { status: "ACTIVE" };

    if (language) {
      examFilter["textMetadata.language"] = String(language).toLowerCase();
    }
    if (examType) examFilter.examType = examType;
    if (authority) examFilter.authority = authority;
    if (state) examFilter.state = state;
    if (scope) examFilter.scope = scope;

    if (search?.trim()) {
      const pattern = { $regex: escapeRegex(search.trim()), $options: "i" };
      // TypingExam has no title/description; search the fields it does have.
      examFilter.$or = [
        { name: pattern },
        { code: pattern },
        { post: pattern },
        { authority: pattern },
      ];
    }

    const specFilter = { status: "PUBLISHED" };

    // Typing speed lives on the specification, not on the exam.
    if (typingSpeed) {
      const speed = Number(typingSpeed);

      if (!Number.isFinite(speed) || speed <= 0) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid typing speed." });
      }

      specFilter["speedRequirements.speed.value"] = speed;
    }

    const matchingExams = await TypingExam.find(examFilter)
      .select("_id")
      .lean();
    specFilter.examId = { $in: matchingExams.map((exam) => exam._id) };

    const result = await paginate(ExamSpecification, {
      filter: specFilter,
      page,
      limit,
      sort: { createdAt: -1, _id: -1 },
      select: full === "true" ? DETAIL_HIDDEN_FIELDS : LIST_FIELDS,
      populate: populateExam,
    });

    const data = result.data.filter((spec) => spec.examId).map(shapeResponse);

    setCacheHeaders(res);

    return res.status(200).json({
      success: true,
      data,
      pagination: result.pagination,
    });
  } catch (error) {
    return next(error);
  }
}

/* GET /exams/exam-specifications/:examId */
export async function getExamSpecification(req, res, next) {
  try {
    const { examId } = req.params;

    if (!OBJECT_ID_RE.test(examId)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid exam ID." });
    }

    const specification = await ExamSpecification.findOne({
      examId,
      status: "PUBLISHED",
    })
      .select(DETAIL_HIDDEN_FIELDS)
      .populate(populateExam)
      .lean();

    if (!specification || !specification.examId) {
      return res.status(404).json({
        success: false,
        message: "Exam specification not found.",
      });
    }

    const { examId: exam, ...spec } = specification;

    const baseSeconds = exam.durationSeconds;
    const extraSeconds = spec.quickFacts?.compensatoryTimeSeconds ?? 0;

    setCacheHeaders(res);

    return res.status(200).json({
      success: true,
      message: "Exam specification retrieved successfully.",
      data: {
        exam,
        specification: spec,
        timing: {
          durationSeconds: baseSeconds,
          compensatoryTimeSeconds: extraSeconds,
          durationWithCompensatorySeconds: baseSeconds + extraSeconds,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /passages
 * Returns every stored passage field (text, wordCount, characterCount,
 * keystrokeCount, difficulty, estimatedDuration, guestAccess, source, ...).
 * Visibility: SYSTEM passages for everyone, USER passages only for their owner,
 * so one user can never list another user's private passages.
 */
export async function listActivePassages(req, res) {
  const ownerId = req.user ? userId(req) : null;

  const query = {
    status: "ACTIVE",
    $or: [
      { source: "SYSTEM" },
      { source: { $exists: false } },
      ...(ownerId ? [{ ownerId }] : []),
    ],
  };

  if (req.validatedQuery?.examId) {
    query.examId = req.validatedQuery.examId;
  }

  const passages = await TypingPassage.find(query)
    .select("-__v")
    .sort({ createdAt: -1 })
    .lean();

  return ok(res, passages);
}

/**
 * POST /custom-passages
 * Body: { examId, title, text, difficulty }
 */
export async function createCustomPassage(req, res) {
  const ownerId = req.user._id;
  const { examId, title, text, difficulty } = req.body;

  const exam = await TypingExam.findById(examId).lean();

  if (!exam || exam.status !== "ACTIVE") {
    throw new HttpError(404, "Exam not found");
  }

  const count = await TypingPassage.countDocuments({
    ownerId,
    source: "USER",
    status: "ACTIVE",
  });

  if (count >= MAX_CUSTOM_PASSAGES_PER_USER) {
    throw new HttpError(
      409,
      `You can keep up to ${MAX_CUSTOM_PASSAGES_PER_USER} custom passages. Delete one to add a new one.`,
    );
  }

  // Language and script are derived from the exam.
  const target = {
    language: exam.textMetadata?.language ?? exam.language,
    script: exam.textMetadata?.script,
  };

  const result = validatePassage({ title, text, difficulty }, target);

  if (!result.ok) {
    throw new HttpError(422, "Invalid passage", result.errors);
  }

  const passage = await TypingPassage.create({
    examId: exam._id,
    title: result.cleaned.title,
    text: result.cleaned.text,
    difficulty: result.cleaned.difficulty,
    language: target.language,
    source: "USER",
    ownerId,
    guestAccess: false,
    status: "ACTIVE",
  });

  return res.status(201).json({
    success: true,
    message: "Custom passage created",
    data: {
      id: passage._id,
      examId: passage.examId,
      title: passage.title,
      text: passage.text,
      difficulty: passage.difficulty,
      language: passage.language,
      stats: result.stats,
      createdAt: passage.createdAt,
    },
  });
}

/**
 * GET /custom-passages?examId=&difficulty=&page=&limit=
 * Only the logged-in user's own passages.
 * Text is not returned in the list.
 */
export async function listMyCustomPassages(req, res) {
  const ownerId = req.user._id;

  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));

  const filter = {
    ownerId,
    source: "USER",
    status: "ACTIVE",
  };

  if (req.query.examId) {
    filter.examId = req.query.examId;
  }

  if (req.query.difficulty) {
    filter.difficulty = req.query.difficulty;
  }

  const [items, total] = await Promise.all([
    TypingPassage.find(filter)
      .select(
        "examId title text language difficulty source status guestAccess wordCount characterCount keystrokeCount estimatedDuration createdAt updatedAt",
      )
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    TypingPassage.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    message: "Custom passages fetched successfully",
    data: items,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  });
}

/**
 * GET /custom-passages/:passageId
 * Returns full text. Owner only.
 */
export async function getCustomPassage(req, res) {
  const ownerId = req.user._id;

  const passage = await TypingPassage.findOne({
    _id: req.params.passageId,
    ownerId,
    source: "USER",
    status: "ACTIVE",
  }).lean();

  // Same 404 for missing and unauthorized passages.
  if (!passage) {
    throw new HttpError(404, "Passage not found");
  }

  return res.json({
    success: true,
    data: passage,
  });
}

/**
 * DELETE /custom-passages/:passageId
 * Deletes only the logged-in user's own custom passage.
 */
export async function deleteCustomPassage(req, res) {
  const ownerId = req.user._id;
  const { passageId } = req.params;

  if (!mongoose.isValidObjectId(passageId)) {
    throw new HttpError(400, "Invalid passage ID");
  }

  const passage = await TypingPassage.findOneAndDelete({
    _id: passageId,
    ownerId,
    source: "USER",
  });

  if (!passage) {
    throw new HttpError(404, "Passage not found");
  }

  return ok(res, {
    message: "Custom passage deleted successfully",
    id: passage._id,
  });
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

  if (passage.language !== exam.textMetadata.language) {
    return fail(res, 422, "Passage language must match exam language.");
  }

  const passageWords = String(passage.text || "")
    .trim()
    .split(/\s+/u)
    .filter(Boolean).length;

  if (passageWords > 1000) {
    return fail(res, 422, "Passage cannot contain more than 1000 words.");
  }

  const layouts = resolveLayouts(exam);
  const keyboardLayout = req.validatedBody.keyboardLayout ?? layouts[0];

  if (!layouts.includes(keyboardLayout)) {
    return fail(
      res,
      422,
      `Keyboard layout must be one of: ${layouts.join(", ")}.`,
    );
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

    keyboardLayout,
    calculationInputs: req.validatedBody.calculationInputs ?? {},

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
      keyboardLayout,
      keyboardLayouts: layouts,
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
 * RESULT QUERIES (shared field lists + ownership lookup)
 * =========================================================
 */

const WORD_FIELDS = [
  "expectedWords",
  "typedWords",
  "correctWords",
  "incorrectWords",
  "missingWords",
  "extraWords",
  "accuracy",
  "grossWpm",
  "correctWpm",
  "elapsedSeconds",
];

const CHARACTER_FIELDS = [
  "expectedCharacters",
  "typedCharacters",
  "correctCharacters",
  "incorrectCharacters",
  "missingCharacters",
  "extraCharacters",
  "accuracy",
  "grossCpm",
  "correctCpm",
  "elapsedSeconds",
];

// Every stored core metric: keystrokes, counting, mistakes, word, character, hybrid.
const CORE_FIELDS = [
  "coreResult.keystrokes",
  "coreResult.counting",
  "coreResult.mistakes",
  ...WORD_FIELDS.map((field) => `coreResult.word.${field}`),
  ...CHARACTER_FIELDS.map((field) => `coreResult.character.${field}`),
  ...WORD_FIELDS.map((field) => `coreResult.hybrid.word.${field}`),
  ...CHARACTER_FIELDS.map((field) => `coreResult.hybrid.character.${field}`),
];

const RESULT_BASE_FIELDS = [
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
  "categoryGroup",
  "details",
  "metadata",
  "createdAt",
];

const RESULT_OFFICIAL_FIELDS = [
  "examCode",
  "engineId",
  "exam",
  "assessmentType",
  "calculationAvailable",
  "marks",
  "speed",
  "errors",
  "qualification",
  "verification",
  "test",
].map((field) => `officialResult.${field}`);

const RESULT_SUMMARY_PROJECTION = [
  ...RESULT_BASE_FIELDS,
  ...RESULT_OFFICIAL_FIELDS,
  ...CORE_FIELDS,
].join(" ");

const ANALYTICS_RESULT_PROJECTION = [
  "_id",
  "attemptId",
  "examId",
  "examType",
  "language",
  "elapsedSeconds",
  "analytics",
  ...CORE_FIELDS,
].join(" ");

function ownedResultFilter(attempt, ownerId) {
  const isDemo = attempt.isDemo === true;

  return {
    attemptId: attempt._id,
    userId: isDemo ? null : ownerId,
    isDemo,
    ...(isDemo ? { expiresAt: { $gt: new Date() } } : {}),
  };
}

// The single "find the result this caller may see" lookup.
function findOwnedResult(attempt, ownerId, select) {
  return TypingResult.findOne(ownedResultFilter(attempt, ownerId))
    .select(select)
    .lean();
}

const resultNotFound = (res) => fail(res, 404, "Result not found.");

function getCoreParts(coreResult = {}) {
  const hybrid = coreResult.hybrid ?? {};

  return {
    word: coreResult.word ?? hybrid.word ?? null,
    character: coreResult.character ?? hybrid.character ?? null,
  };
}

// Compact core metrics: word, character, keystrokes, counting, mistakes.
function getCompactCoreMetrics(coreResult, _examType) {
  const { word, character } = getCoreParts(coreResult);
  const metrics = {};

  if (word) {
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
      elapsedSeconds: word.elapsedSeconds,
    };
  }

  if (character) {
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
      elapsedSeconds: character.elapsedSeconds,
    };
  }

  if (coreResult?.keystrokes) metrics.keystrokes = coreResult.keystrokes;
  if (coreResult?.counting) metrics.counting = coreResult.counting;
  if (coreResult?.mistakes) metrics.mistakes = coreResult.mistakes;

  return metrics;
}

function getCoreCountSummary(coreResult, examType) {
  const { word, character } = getCoreParts(coreResult);

  const words = word
    ? {
        expected: word.expectedWords ?? 0,
        typed: word.typedWords ?? 0,
        correct: word.correctWords ?? 0,
        incorrect: word.incorrectWords ?? 0,
        missing: word.missingWords ?? 0,
        extra: word.extraWords ?? 0,
      }
    : null;

  const characters = character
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
          // HYBRID sums both units; WORD / CHARACTER total their own unit
          // only, so the secondary metric never inflates the primary total.
          total:
            examType === "HYBRID"
              ? wordCount + characterCount
              : examType === "CHARACTER"
                ? characterCount
                : wordCount,
        },
      ];
    }),
  );

  return { words, characters, errors };
}

// One payload for both a fresh submit and an idempotent replay.
function buildSubmitResultPayload(
  result,
  attempt,
  { inputEventsFallback = null, analyticsAvailable } = {},
) {
  const data = result.toObject ? result.toObject() : result;
  const official = data.officialResult ?? {};

  return {
    id: data._id,
    attemptId: data.attemptId,
    status: attempt.status,
    submittedAt: attempt.submittedAt ?? null,
    elapsedSeconds: data.elapsedSeconds,
    examType: data.examType,
    language: data.language,
    assessmentType: official.assessmentType ?? null,
    marks: official.marks ?? null,
    speed: official.speed ?? null,
    qualification: official.qualification ?? null,

    verification: official.verification ?? {
      officialCalculationAvailable: data.officialCalculationAvailable ?? false,
      reason: data.officialCalculationReason ?? null,
    },

    // WORD exams return both the word and the character result.
    coreMetrics: getCompactCoreMetrics(data.coreResult, data.examType),
    details: data.details ?? null,

    ...(analyticsAvailable !== undefined ? { analyticsAvailable } : {}),
    inputEvents: data.metadata?.inputEvents ?? inputEventsFallback,
  };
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
    lowestWpm: summary.words
      ? (persisted.lowestWpm ?? lowest(wordSpeeds))
      : undefined,
    lowestCpm: summary.characters
      ? (persisted.lowestCpm ?? lowest(characterSpeeds))
      : undefined,
  };

  const isCharacter = data.examType === "CHARACTER";
  const isHybrid = data.examType === "HYBRID";
  // WORD exams also carry a CHARACTER result; expose it alongside the word one.
  const showCharacter = !isCharacter && Boolean(summary.characters);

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

  const unitSummary = isCharacter ? summary.characters : summary.words;
  const correctCount = unitSummary?.correct ?? 0;
  const incorrectCount = unitSummary?.incorrect ?? 0;
  const missingCount = unitSummary?.missing ?? 0;
  const extraCount = unitSummary?.extra ?? 0;

  const charts = {
    speedTrend: {
      available: timeline.some((point) => Number.isFinite(point.speed)),
      unit: speedUnit,
      data: timeline.map(({ interval, speed, characterSpeed }) => ({
        interval,
        speed,
        ...(showCharacter ? { characterSpeed } : {}),
      })),
    },

    accuracyTrend: {
      available: timeline.some((point) => Number.isFinite(point.accuracy)),
      unit: "PERCENT",
      data: timeline.map(({ interval, accuracy, characterAccuracy }) => ({
        interval,
        accuracy,
        ...(showCharacter ? { characterAccuracy } : {}),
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

        ...(showCharacter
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
          ...(showCharacter
            ? {
                wordCount: summary.words?.incorrect ?? 0,
                characterCount: summary.characters?.incorrect ?? 0,
              }
            : {}),
        },
        {
          type: "missing",
          count: missingCount,
          ...(showCharacter
            ? {
                wordCount: summary.words?.missing ?? 0,
                characterCount: summary.characters?.missing ?? 0,
              }
            : {}),
        },
        {
          type: "extra",
          count: extraCount,
          ...(showCharacter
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

      ...(showCharacter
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
          ...(showCharacter ? { characterSpeed: point.characterSpeed } : {}),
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

        ...(showCharacter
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

      ...(showCharacter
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
    keystrokes: coreResult.keystrokes ?? null,
    counting: coreResult.counting ?? null,
    mistakes: coreResult.mistakes ?? null,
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

  // Drop snapshots taken after the attempt time (timer drift, late submit).
  // The final snapshot added below covers that moment.
  for (let index = timeline.length - 1; index >= 0; index -= 1) {
    if (timeline[index].elapsedSeconds > elapsedSeconds) {
      timeline.splice(index, 1);
    }
  }

  // A snapshot at 0s carries no information and the core engines require
  // strictly positive timestamps, so drop it instead of failing the submit.
  for (let index = timeline.length - 1; index >= 0; index -= 1) {
    if (timeline[index].elapsedSeconds <= 0) timeline.splice(index, 1);
  }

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

  for (const list of [performanceTimeline, inputEvents]) {
    if (!Array.isArray(list)) continue;

    for (const item of list) {
      includeElapsed(
        item?.elapsedSeconds ??
          (Number.isFinite(item?.elapsedMs) ? item.elapsedMs / 1000 : null),
      );
    }
  }

  return latestElapsedSeconds;
}

/**
 * =========================================================
 * SMALL NUMERIC HELPERS
 * =========================================================
 */

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function roundTo(value, places = 2) {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function nonNegative(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function meanOf(values) {
  return values.length
    ? values.reduce((sum, value) => sum + value, 0) / values.length
    : null;
}

function stdDevOf(values) {
  if (values.length < 2) return 0;
  const mean = meanOf(values);
  return Math.sqrt(
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length,
  );
}

function finiteValues(values) {
  return values.filter((value) => Number.isFinite(value));
}

/**
 * =========================================================
 * TYPING ANALYTICS (TypingAnalytics model)
 * =========================================================
 *
 * The core engines return CUMULATIVE snapshots. The TypingAnalytics model
 * stores PER-INTERVAL values plus separate cumulative counters, so every
 * interval here is derived from the engines' net-change fields.
 */

function buildIntervalMetric(unit, point) {
  if (!point) return undefined;

  const isWord = unit === "word";
  const prefix = isWord ? "Words" : "Characters";

  const typedDelta = nonNegative(point[`netTyped${prefix}Change`]);
  const correctDelta = nonNegative(point[`netCorrect${prefix}Change`]);
  const incorrectDelta = nonNegative(point[`netIncorrect${prefix}Change`]);
  const extraDelta = nonNegative(point[`netExtra${prefix}Change`]);

  const intervalMinutes = nonNegative(point.intervalSeconds) / 60;
  const perMinute = (count) =>
    intervalMinutes > 0 ? roundTo(count / intervalMinutes) : 0;

  const accuracy =
    typedDelta > 0
      ? roundTo(clampNumber((correctDelta / typedDelta) * 100, 0, 100))
      : null;

  if (isWord) {
    return {
      typedWords: typedDelta,
      correctWords: correctDelta,
      incorrectWords: incorrectDelta,
      // "Missing" is the part of the passage not typed yet, so it has no
      // meaningful per-interval value.
      missingWords: null,
      extraWords: extraDelta,
      grossWpm: perMinute(typedDelta),
      correctWpm: perMinute(correctDelta),
      accuracy,
      cumulativeTypedWords: nonNegative(point.typedWords),
      cumulativeCorrectWords: nonNegative(point.correctWords),
    };
  }

  return {
    typedCharacters: typedDelta,
    correctCharacters: correctDelta,
    incorrectCharacters: incorrectDelta,
    missingCharacters: null,
    extraCharacters: extraDelta,
    grossCpm: perMinute(typedDelta),
    correctCpm: perMinute(correctDelta),
    accuracy,
    cumulativeTypedCharacters: nonNegative(point.typedCharacters),
    cumulativeCorrectCharacters: nonNegative(point.correctCharacters),
  };
}

function summarizeSpeed(values) {
  const speeds = finiteValues(values);
  if (!speeds.length) return {};

  const mean = meanOf(speeds);
  const deviation = stdDevOf(speeds);

  return {
    highest: roundTo(Math.max(...speeds)),
    lowest: roundTo(Math.min(...speeds)),
    average: roundTo(mean),
    firstInterval: roundTo(speeds[0]),
    lastInterval: roundTo(speeds.at(-1)),
    consistencyPercentage:
      mean > 0
        ? roundTo(clampNumber(100 - (deviation / mean) * 100, 0, 100))
        : 0,
    speedVariation: roundTo(deviation),
  };
}

function summarizeAccuracy(values) {
  const accuracies = finiteValues(values);
  if (!accuracies.length) return {};

  return {
    average: roundTo(meanOf(accuracies)),
    highest: roundTo(Math.max(...accuracies)),
    lowest: roundTo(Math.min(...accuracies)),
    firstInterval: roundTo(accuracies[0]),
    lastInterval: roundTo(accuracies.at(-1)),
  };
}

function buildMetricAnalytics(items, key, speedField, volume) {
  const speeds = items.map((item) => item[key]?.[speedField]);
  const accuracies = items.map((item) => item[key]?.accuracy);

  return {
    speed: summarizeSpeed(speeds),
    accuracy: summarizeAccuracy(accuracies),
    volume,
  };
}

function coefficientOfVariation(values) {
  const speeds = finiteValues(values);
  const mean = meanOf(speeds);
  return speeds.length > 1 && mean > 0 ? stdDevOf(speeds) / mean : null;
}

function buildActivityAnalytics(core) {
  const input =
    core.word?.inputAnalytics?.available === true
      ? core.word.inputAnalytics
      : core.character?.inputAnalytics?.available === true
        ? core.character.inputAnalytics
        : null;

  if (!input) return {};

  const timing = input.timing ?? {};
  const pauseCount = Number(timing.pauseCount) || 0;
  const totalPauseSeconds = Number(timing.longEventGapSeconds) || 0;

  return {
    totalInputEvents: input.totalEvents ?? null,
    insertionCount: input.insertionCount ?? null,
    deletionCount: input.deletionCount ?? null,
    replacementCount: input.replacementCount ?? null,
    backspaceCount: input.backspaceCount ?? null,
    deleteKeyCount: input.forwardDeleteCount ?? null,
    pauseCount,
    totalPauseSeconds,
    longestPauseSeconds: timing.longestPauseSeconds ?? null,
    averagePauseSeconds: pauseCount
      ? roundTo(totalPauseSeconds / pauseCount, 3)
      : 0,
    activeTypingSeconds: timing.shortEventGapSeconds ?? null,
    idleSeconds: totalPauseSeconds,
    correctionRate: input.correctionRate ?? null,
  };
}

function buildInsights(items, wordAnalytics, characterAnalytics) {
  const primary = items.map(
    (item) => item.word?.correctWpm ?? item.character?.correctCpm ?? null,
  );
  const accuracy = items.map(
    (item) => item.word?.accuracy ?? item.character?.accuracy ?? null,
  );

  const speeds = primary.filter(Number.isFinite);
  const accuracies = accuracy.filter(Number.isFinite);

  let strongestInterval = null;
  let weakestInterval = null;

  primary.forEach((speed, index) => {
    if (!Number.isFinite(speed)) return;
    const interval = items[index].interval;

    if (strongestInterval === null || speed > primary[strongestInterval - 1]) {
      strongestInterval = interval;
    }
    if (weakestInterval === null || speed < primary[weakestInterval - 1]) {
      weakestInterval = interval;
    }
  });

  const hasTrend = speeds.length >= 2;

  const speedDropDetected = hasTrend
    ? speeds.some(
        (speed, index) => index > 0 && speed < speeds[index - 1] * 0.8,
      )
    : null;

  const accuracyDropDetected =
    accuracies.length >= 2
      ? accuracies.some(
          (value, index) => index > 0 && value < accuracies[index - 1] - 5,
        )
      : null;

  const wordCv = wordAnalytics
    ? coefficientOfVariation(items.map((item) => item.word?.correctWpm))
    : null;
  const characterCv = characterAnalytics
    ? coefficientOfVariation(items.map((item) => item.character?.correctCpm))
    : null;

  let mostConsistentMetric = "NONE";
  if (wordCv !== null && characterCv !== null) {
    mostConsistentMetric = wordCv <= characterCv ? "WORD" : "CHARACTER";
  } else if (wordCv !== null) {
    mostConsistentMetric = "WORD";
  } else if (characterCv !== null) {
    mostConsistentMetric = "CHARACTER";
  }

  return {
    speedImproved: hasTrend ? speeds.at(-1) > speeds[0] : null,
    accuracyImproved:
      accuracies.length >= 2 ? accuracies.at(-1) > accuracies[0] : null,
    speedDropDetected,
    accuracyDropDetected,
    strongestInterval,
    weakestInterval,
    mostConsistentMetric,
  };
}

/**
 * Build a TypingAnalytics document (without ids) from a core result.
 */
function buildTypingAnalyticsDocument(coreResult, examType, elapsedSeconds) {
  const word = coreResult.word ?? coreResult.hybrid?.word ?? null;
  const character =
    coreResult.character ?? coreResult.hybrid?.character ?? null;

  const stored = buildStoredCoreResult({ word, character });

  const wordTimeline = word?.performanceTimeline ?? [];
  const characterTimeline = character?.performanceTimeline ?? [];
  const pointCount = Math.max(wordTimeline.length, characterTimeline.length);

  const speedTimeline = Array.from({ length: pointCount }, (_, index) => {
    const wordPoint = wordTimeline[index];
    const characterPoint = characterTimeline[index];
    const reference = wordPoint ?? characterPoint;

    const startSeconds = nonNegative(reference.intervalStartMs) / 1000;
    const endSeconds =
      nonNegative(reference.intervalEndMs) / 1000 ||
      nonNegative(reference.elapsedSeconds);

    return {
      interval: index + 1,
      minute: Math.max(1, Math.ceil(endSeconds / 60)),
      startSeconds,
      endSeconds,
      intervalSeconds: nonNegative(reference.intervalSeconds),
      word: buildIntervalMetric("word", wordPoint),
      character: buildIntervalMetric("character", characterPoint),
    };
  });

  const longestInterval = Math.max(
    0,
    ...speedTimeline.map((item) => item.intervalSeconds),
  );

  const wordAnalytics = stored.word
    ? buildMetricAnalytics(speedTimeline, "word", "correctWpm", {
        total: stored.word.typedWords,
        correct: stored.word.correctWords,
        incorrect: stored.word.incorrectWords,
        missing: stored.word.missingWords,
        extra: stored.word.extraWords,
      })
    : null;

  const characterAnalytics = stored.character
    ? buildMetricAnalytics(speedTimeline, "character", "correctCpm", {
        total: stored.character.typedCharacters,
        correct: stored.character.correctCharacters,
        incorrect: stored.character.incorrectCharacters,
        missing: stored.character.missingCharacters,
        extra: stored.character.extraCharacters,
      })
    : null;

  return {
    examType,
    metricAvailability: {
      word: Boolean(stored.word),
      character: Boolean(stored.character),
    },
    intervalSeconds: longestInterval >= 1 ? Math.round(longestInterval) : 60,
    totalDurationSeconds: nonNegative(elapsedSeconds),
    speedTimeline,
    wordAnalytics,
    characterAnalytics,
    activityAnalytics: buildActivityAnalytics({ word, character }),
    insights: buildInsights(speedTimeline, wordAnalytics, characterAnalytics),
    available: speedTimeline.length > 0,
  };
}

/**
 * Convert a stored TypingAnalytics document into the flat analytics shape
 * consumed by buildTypingAnalyticsResponse() and the frontend.
 */
function toLegacyAnalytics(document) {
  if (!document) return null;

  const data = document.toObject ? document.toObject() : document;

  const metricType =
    data.examType === "HYBRID"
      ? "WPM_AND_CPM"
      : data.examType === "CHARACTER"
        ? "CPM"
        : "WPM";

  if (!data.available || !data.speedTimeline?.length) {
    return {
      available: false,
      intervalSeconds: data.intervalSeconds ?? 60,
      metricType,
      speedTimeline: [],
      metricAvailability: data.metricAvailability ?? null,
    };
  }

  const speedTimeline = data.speedTimeline.map((item) => ({
    minute: item.minute ?? item.interval,
    interval: item.interval,
    startSeconds: item.startSeconds,
    endSeconds: item.endSeconds,
    intervalSeconds: item.intervalSeconds,

    typedWords: item.word?.typedWords ?? undefined,
    correctWords: item.word?.correctWords ?? undefined,
    incorrectWords: item.word?.incorrectWords ?? undefined,
    extraWords: item.word?.extraWords ?? undefined,
    grossWpm: item.word?.grossWpm ?? undefined,
    correctWpm: item.word?.correctWpm ?? undefined,
    wordAccuracy: item.word?.accuracy ?? undefined,
    cumulativeTypedWords: item.word?.cumulativeTypedWords ?? undefined,
    cumulativeCorrectWords: item.word?.cumulativeCorrectWords ?? undefined,

    typedCharacters: item.character?.typedCharacters ?? undefined,
    correctCharacters: item.character?.correctCharacters ?? undefined,
    incorrectCharacters: item.character?.incorrectCharacters ?? undefined,
    extraCharacters: item.character?.extraCharacters ?? undefined,
    grossCpm: item.character?.grossCpm ?? undefined,
    correctCpm: item.character?.correctCpm ?? undefined,
    characterAccuracy: item.character?.accuracy ?? undefined,
    cumulativeTypedCharacters:
      item.character?.cumulativeTypedCharacters ?? undefined,
    cumulativeCorrectCharacters:
      item.character?.cumulativeCorrectCharacters ?? undefined,

    accuracy:
      data.examType === "WORD"
        ? (item.word?.accuracy ?? undefined)
        : data.examType === "CHARACTER"
          ? (item.character?.accuracy ?? undefined)
          : undefined,
  }));

  const analytics = {
    available: true,
    intervalSeconds: data.intervalSeconds,
    metricType,
    speedTimeline,
    metricAvailability: data.metricAvailability ?? null,
    activity: data.activityAnalytics ?? null,
    insights: data.insights ?? null,
  };

  if (data.wordAnalytics) {
    analytics.highestWpm = data.wordAnalytics.speed?.highest ?? null;
    analytics.lowestWpm = data.wordAnalytics.speed?.lowest ?? null;
    analytics.averageWpm = data.wordAnalytics.speed?.average ?? null;
    analytics.averageWordAccuracy =
      data.wordAnalytics.accuracy?.average ?? null;
    analytics.wordConsistencyPercentage =
      data.wordAnalytics.speed?.consistencyPercentage ?? null;
  }

  if (data.characterAnalytics) {
    analytics.highestCpm = data.characterAnalytics.speed?.highest ?? null;
    analytics.lowestCpm = data.characterAnalytics.speed?.lowest ?? null;
    analytics.averageCpm = data.characterAnalytics.speed?.average ?? null;
    analytics.averageCharacterAccuracy =
      data.characterAnalytics.accuracy?.average ?? null;
    analytics.characterConsistencyPercentage =
      data.characterAnalytics.speed?.consistencyPercentage ?? null;
  }

  if (data.examType !== "HYBRID") {
    analytics.averageAccuracy =
      data.examType === "WORD"
        ? (analytics.averageWordAccuracy ?? null)
        : (analytics.averageCharacterAccuracy ?? null);
  }

  return analytics;
}

async function loadLegacyAnalytics(attemptId, fallback = null) {
  const document = await TypingAnalytics.findOne({ attemptId }).lean();
  return document ? toLegacyAnalytics(document) : fallback;
}

/**
 * =========================================================
 * WORD / CHARACTER DETAIL DOCUMENTS
 * =========================================================
 */

function topFrequent(items, pick, field, limit = 10) {
  const counts = new Map();

  for (const item of items) {
    const value = pick(item);
    if (typeof value !== "string" || !value) continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }

  return Array.from(counts, ([value, count]) => ({ [field]: value, count }))
    .sort(
      (a, b) =>
        b.count - a.count || String(a[field]).localeCompare(String(b[field])),
    )
    .slice(0, limit);
}

function validIndex(item) {
  return Number.isInteger(item?.index) && item.index >= 1;
}

function result_language_fallback(examCode) {
  try {
    return getExamConfig(examCode)?.language ?? "";
  } catch {
    return "";
  }
}

function resolveComparisonOptions(examCode, key) {
  let config = {};

  try {
    config = getExamConfig(examCode) ?? {};
  } catch {
    config = {};
  }

  return { ...(config.counting ?? {}), ...(config[key] ?? {}) };
}

function buildWordResultDocument(word, context) {
  const options = {
    ...resolveComparisonOptions(context.examCode, "wordCounting"),
    ...context.counting,
  };

  const errors = {
    incorrect: (word.errors?.incorrect ?? []).filter(validIndex),
    missing: (word.errors?.missing ?? []).filter(validIndex),
    extra: (word.errors?.extra ?? []).filter(validIndex),
  };

  const mapError = (error) => ({
    index: error.index,
    expected: error.expected ?? null,
    typed: error.typed ?? null,
    word: error.word ?? null,
    expectedOffset: Number.isInteger(error.expectedPosition?.start)
      ? error.expectedPosition.start
      : null,
    typedOffset: Number.isInteger(error.typedPosition?.start)
      ? error.typedPosition.start
      : null,
  });

  const expected = metricOrZero(word.expectedWords);
  const typed = metricOrZero(word.typedWords);
  const correct = metricOrZero(word.correctWords);
  const incorrect = metricOrZero(word.incorrectWords);
  const missing = metricOrZero(word.missingWords);
  const extra = metricOrZero(word.extraWords);
  const totalErrors = incorrect + missing + extra;

  const completion =
    expected > 0
      ? roundTo(clampNumber(((correct + incorrect) / expected) * 100, 0, 100))
      : 0;

  // Position sections over the expected passage (1-based word indexes).
  const sectionTotal = Math.min(4, expected);
  const sections = [];

  for (let section = 0; section < sectionTotal; section += 1) {
    const start = Math.floor((section * expected) / sectionTotal);
    const end = Math.floor(((section + 1) * expected) / sectionTotal);
    const size = end - start;
    if (size <= 0) continue;

    const inSection = (error) => error.index > start && error.index <= end;
    const sectionIncorrect = errors.incorrect.filter(inSection).length;
    const sectionMissing = errors.missing.filter(inSection).length;
    const sectionCorrect = Math.max(
      0,
      size - sectionIncorrect - sectionMissing,
    );

    sections.push({
      section: section + 1,
      startIndex: start + 1,
      endIndex: end,
      expectedWords: size,
      typedWords: sectionCorrect + sectionIncorrect,
      correctWords: sectionCorrect,
      incorrectWords: sectionIncorrect,
      missingWords: sectionMissing,
      // Extra words have typed-text positions, not passage positions.
      extraWords: 0,
      accuracy: roundTo((sectionCorrect / size) * 100),
    });
  }

  return {
    attemptId: context.attemptId,
    typingResultId: context.typingResultId,
    userId: context.userId,
    language: context.language,

    comparison: {
      caseSensitive: options.caseSensitive ?? false,
      punctuationSensitive: options.punctuationSensitive ?? true,
      whitespaceSensitive: options.whitespaceSensitive ?? false,
      normalization: options.unicodeNormalization ?? "NFC",
    },

    metrics: {
      expectedWords: expected,
      typedWords: typed,
      correctWords: correct,
      incorrectWords: incorrect,
      missingWords: missing,
      extraWords: extra,
      completionPercentage: completion,
      remainingPercentage: roundTo(100 - completion),
    },

    performance: {
      accuracy: clampNumber(metricOrZero(word.accuracy), 0, 100),
      grossWpm: metricOrZero(word.grossWpm),
      correctWpm: metricOrZero(word.correctWpm),
      elapsedSeconds: metricOrZero(word.elapsedSeconds),
    },

    errorMetrics: {
      totalErrors,
      errorRate:
        Math.max(expected, typed) > 0
          ? roundTo((totalErrors / Math.max(expected, typed)) * 100)
          : 0,
      incorrectCount: incorrect,
      missingCount: missing,
      extraCount: extra,
    },

    errors: {
      incorrect: errors.incorrect.map(mapError),
      missing: errors.missing.map(mapError),
      extra: errors.extra.map(mapError),
    },

    frequentErrors: {
      incorrect: topFrequent(errors.incorrect, (e) => e.expected, "word"),
      missing: topFrequent(errors.missing, (e) => e.word, "word"),
      extra: topFrequent(errors.extra, (e) => e.word, "word"),
    },

    positionAnalytics: { sectionCount: sections.length, sections },

    isDemo: context.isDemo,
    expiresAt: context.expiresAt,
  };
}

function buildCharacterResultDocument(character, context) {
  const options = {
    ...resolveComparisonOptions(context.examCode, "characterCounting"),
    ...context.counting,
  };

  const text = character.textMetrics ?? {};
  const accuracy = character.accuracyMetrics ?? {};
  const speed = character.speedMetrics ?? {};
  const errorMetrics = character.errorMetrics ?? {};
  const distribution = errorMetrics.errorDistribution ?? {};

  const errors = {
    incorrect: (character.errors?.incorrect ?? []).filter(validIndex),
    missing: (character.errors?.missing ?? []).filter(validIndex),
    extra: (character.errors?.extra ?? []).filter(validIndex),
  };

  const mapError = (error) => ({
    index: error.index,
    expected: error.expected ?? null,
    typed: error.typed ?? null,
    character: error.character ?? null,
    expectedOffset: Number.isInteger(error.expectedOffset)
      ? error.expectedOffset
      : null,
    typedOffset: Number.isInteger(error.typedOffset) ? error.typedOffset : null,
  });

  const sections = (character.positionAnalytics?.sections ?? [])
    .filter((section) => section.expectedCharacters > 0)
    .map((section) => ({
      section: section.section,
      startIndex: section.startIndex,
      endIndex: section.endIndex,
      expectedCharacters: section.expectedCharacters,
      typedCharacters:
        (section.correctCharacters ?? 0) + (section.incorrectCharacters ?? 0),
      correctCharacters: section.correctCharacters ?? 0,
      incorrectCharacters: section.incorrectCharacters ?? 0,
      missingCharacters: section.missingCharacters ?? 0,
      extraCharacters: 0,
      accuracy: section.accuracy,
    }));

  return {
    attemptId: context.attemptId,
    typingResultId: context.typingResultId,
    userId: context.userId,
    language: context.language,

    unicode: {
      normalization: options.unicodeNormalization ?? "NFC",
      segmentation: options.segmentationUnit ?? "GRAPHEME",
      offsetUnit: "UTF16_CODE_UNIT",
      countWhitespace: options.countWhitespace ?? true,
      caseSensitive: options.caseSensitive ?? false,
      punctuationSensitive: options.punctuationSensitive ?? true,
    },

    metrics: {
      expectedCharacters: metricOrZero(text.expectedCharacters),
      typedCharacters: metricOrZero(text.typedCharacters),
      correctCharacters: metricOrZero(text.correctCharacters),
      incorrectCharacters: metricOrZero(text.incorrectCharacters),
      missingCharacters: metricOrZero(text.missingCharacters),
      extraCharacters: metricOrZero(text.extraCharacters),
      completionPercentage: clampNumber(
        metricOrZero(text.completionPercentage),
        0,
        100,
      ),
      remainingPercentage: clampNumber(
        metricOrZero(text.remainingPercentage),
        0,
        100,
      ),
    },

    performance: {
      accuracy: clampNumber(
        metricOrZero(accuracy.expectedCharacterAccuracy),
        0,
        100,
      ),
      grossCpm: metricOrZero(speed.grossCpm),
      correctCpm: metricOrZero(speed.correctCpm),
      elapsedSeconds: metricOrZero(character.timeMetrics?.elapsedSeconds),
    },

    errorMetrics: {
      totalErrors: metricOrZero(errorMetrics.totalErrors),
      errorRate: metricOrZero(errorMetrics.errorRate),
      substitutionCount: metricOrZero(errorMetrics.substitutionCount),
      insertionCount: metricOrZero(errorMetrics.insertionCount),
      deletionCount: metricOrZero(errorMetrics.deletionCount),
      errorDistribution: {
        substitution: metricOrZero(distribution.incorrect),
        insertion: metricOrZero(distribution.extra),
        deletion: metricOrZero(distribution.missing),
      },
    },

    errors: {
      incorrect: errors.incorrect.map(mapError),
      missing: errors.missing.map(mapError),
      extra: errors.extra.map(mapError),
    },

    frequentErrors: {
      incorrect: topFrequent(errors.incorrect, (e) => e.typed, "character"),
      missing: topFrequent(errors.missing, (e) => e.character, "character"),
      extra: topFrequent(errors.extra, (e) => e.character, "character"),
    },

    positionAnalytics: { sectionCount: sections.length, sections },

    isDemo: context.isDemo,
    expiresAt: context.expiresAt,
  };
}

/**
 * Insert-once upsert keyed by attemptId. A retry or a concurrent request can
 * never overwrite or duplicate an already stored document.
 */
async function upsertByAttempt(Model, attemptId, payload) {
  const document = new Model(payload);
  await document.validate();

  const data = document.toObject();
  delete data.attemptId;
  delete data.createdAt;
  delete data.updatedAt;

  try {
    await Model.updateOne(
      { attemptId },
      { $setOnInsert: data },
      { upsert: true },
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }

  return Model.findOne({ attemptId }).select("_id typingResultId").lean();
}

/**
 * Persist TypingAnalytics + WordResult + CharacterResult for one attempt.
 *
 * Returns the TypingResult id every detail document points to, plus the
 * detail ids that must be stored on TypingResult.details.
 */
async function persistDetailedResults({
  core,
  examType,
  examCode,
  language,
  attemptId,
  ownerId,
  isDemo,
  expiresAt,
  elapsedSeconds,
}) {
  if (typeof language !== "string" || !language) {
    throw new Error("language is required to store detailed results");
  }

  const word = core.word ?? core.hybrid?.word ?? null;
  const character = core.character ?? core.hybrid?.character ?? null;

  const base = {
    attemptId,
    userId: ownerId ?? null,
    language,
    isDemo,
    expiresAt,
  };

  const analyticsDocument = buildTypingAnalyticsDocument(
    core,
    examType,
    elapsedSeconds,
  );

  const analyticsRow = await upsertByAttempt(TypingAnalytics, attemptId, {
    ...base,
    ...analyticsDocument,
    typingResultId: new mongoose.Types.ObjectId(),
  });

  // The first writer decides the TypingResult id (safe under retries).
  const typingResultId = analyticsRow.typingResultId;
  const context = {
    ...base,
    typingResultId,
    examCode,
    counting: core.counting ?? {},
  };

  const wordRow = word
    ? await upsertByAttempt(
        WordResult,
        attemptId,
        buildWordResultDocument(word, context),
      )
    : null;

  const characterRow = character
    ? await upsertByAttempt(
        CharacterResult,
        attemptId,
        buildCharacterResultDocument(character, context),
      )
    : null;

  return {
    typingResultId,
    details: {
      wordResultId: wordRow?._id ?? null,
      characterResultId: characterRow?._id ?? null,
      analyticsId: analyticsRow._id,
    },
    analytics: toLegacyAnalytics(analyticsDocument),
  };
}

/**
 * Input-event failures must not discard an otherwise valid result: scoring
 * depends only on typedText, so such a submission is re-run without events.
 */
function isInputEventError(error) {
  return /input event|selection(Start|End)After/i.test(error?.message ?? "");
}

function isClientPayloadError(error) {
  return (
    (error instanceof TypeError || error instanceof RangeError) &&
    /timeline|snapshot|elapsed|typedText|inputEvents|resource limit|too many/i.test(
      error.message ?? "",
    )
  );
}

/**
 * Explain why an input-event list does not replay to the submitted text.
 * Stored on the result so a frontend bug can be traced from the data.
 */
function diagnoseInputEventReplay(events, finalText) {
  let text = "";

  for (let index = 0; index < events.length; index += 1) {
    const event = events[index] ?? {};
    const { start, end, insertedText = "", deletedText = "" } = event;

    if (!Number.isInteger(start) || !Number.isInteger(end) || end < start) {
      return {
        failedEventIndex: index,
        sequence: event.sequence ?? null,
        problem: "INVALID_OFFSETS",
      };
    }

    if (start > text.length || end > text.length) {
      return {
        failedEventIndex: index,
        sequence: event.sequence ?? null,
        problem: "OFFSET_OUTSIDE_TEXT",
        start,
        end,
        currentLength: text.length,
      };
    }

    if (text.slice(start, end) !== deletedText) {
      return {
        failedEventIndex: index,
        sequence: event.sequence ?? null,
        problem: "DELETED_TEXT_MISMATCH",
        expectedDeleted: text.slice(start, end).slice(0, 40),
        receivedDeleted: String(deletedText).slice(0, 40),
      };
    }

    text = text.slice(0, start) + insertedText + text.slice(end);
  }

  let at = 0;
  while (
    at < text.length &&
    at < finalText.length &&
    text[at] === finalText[at]
  )
    at += 1;

  return {
    problem: "FINAL_TEXT_MISMATCH",
    replayedLength: text.length,
    submittedLength: finalText.length,
    firstDifferenceAt: at,
    replayedSnippet: text.slice(Math.max(0, at - 15), at + 25),
    submittedSnippet: finalText.slice(Math.max(0, at - 15), at + 25),
  };
}

function toDetailRecord(unit, type, item) {
  const content = unit === "WORD" ? item.word : item.character;

  const expected =
    type === "incorrect"
      ? (item.expected ?? null)
      : type === "missing"
        ? (content ?? null)
        : null;

  const typed =
    type === "incorrect"
      ? (item.typed ?? null)
      : type === "extra"
        ? (content ?? null)
        : null;

  const span = (offset, text) =>
    Number.isInteger(offset)
      ? { start: offset, end: offset + String(text ?? "").length }
      : null;

  return {
    unit,
    type,
    index: item.index,
    expected,
    typed,
    expectedPosition: span(item.expectedOffset, expected),
    typedPosition: span(item.typedOffset, typed),
  };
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
      return ok(res, {
        result: buildSubmitResultPayload(existingResult, attempt),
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

  // Resolve the language once; every record written below uses this value.
  const examLanguage = String(
    exam.textMetadata.language ||
      passage.language ||
      result_language_fallback(examCode),
  )
    .trim()
    .toLowerCase();

  if (!examLanguage) {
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

  // Prefer frontend elapsed time when it is present, but only within a small
  // tolerance of the server clock: a lower value would inflate the speed.
  const frontendElapsed = getFrontendElapsedSeconds(
    performanceTimeline,
    inputEvents,
  );
  const clockTolerance = positiveMinutes("TYPING_CLOCK_TOLERANCE_SECONDS", 15);
  const elapsed = Math.max(
    0.001,
    serverElapsed - clockTolerance,
    Math.min(frontendElapsed ?? serverElapsed, serverElapsed),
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

    // if (!examFinished && typedUnits < minimumTypedUnits) {
    //   const unit = exam.examType === "CHARACTER" ? "characters" : "words";

    //   return fail(
    //     res,
    //     400,
    //     `You must type at least ${minimumTypedUnits} ${unit} before submitting.`,
    //   );
    // }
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

  // Database configuration used by the core and the exam calculation.
  const examData = exam.toObject ? exam.toObject() : exam;
  const keyboardLayout = attempt.keyboardLayout || resolveLayouts(examData)[0];

  const runCoreCalculation = (events) =>
    calculateCoreResultByType({
      examCode,
      examType: exam.examType,
      language: examLanguage,

      exam: examData,
      keyboardLayout,

      expectedText: attempt.originalText,
      typedText: finalTypedText,

      elapsedSeconds: elapsed,

      // Normalized cumulative snapshots.
      performanceTimeline: finalizedPerformanceTimeline,

      // Original frontend editing-event data.
      inputEvents: events,
    });

  const inputEventsInfo = {
    status: finalizedInputEvents.length ? "VERIFIED" : "NOT_PROVIDED",
    count: finalizedInputEvents.length,
    reason: null,
  };

  let core;

  try {
    try {
      core = runCoreCalculation(finalizedInputEvents);
    } catch (error) {
      // Scoring depends only on typedText, so unusable edit events must not
      // discard the result. Re-run without them and record why.
      if (finalizedInputEvents.length && isInputEventError(error)) {
        inputEventsInfo.status = "REJECTED";
        inputEventsInfo.reason = error.message;
        inputEventsInfo.diagnostics = diagnoseInputEventReplay(
          finalizedInputEvents,
          finalTypedText,
        );
        core = runCoreCalculation([]);
      } else {
        throw error;
      }
    }
  } catch (error) {
    if (isClientPayloadError(error)) {
      return fail(res, 400, error.message);
    }
    throw error;
  }

  if (!core) {
    return fail(res, 500, "Core typing calculation failed.");
  }

  // --------------------------------------------------
  // PART 2: EXAM-SPECIFIC RESULT
  // --------------------------------------------------

  const specification = await ExamSpecification.findOne({
    examId: exam._id,
    status: "PUBLISHED",
  }).lean();

  let rawExamResult = null;

  try {
    rawExamResult = calculateExamResult({
      examCode,
      coreResult: core,
      user,
      context: {
        exam: examData,
        specification,
        passage,
        language: examLanguage,
        keyboardLayout,
        durationSeconds,
        elapsedSeconds: elapsed,
        candidateInputs: attempt.calculationInputs ?? {},
      },
    });
  } catch (error) {
    // The core result must be saved even if an exam engine fails.
    console.error("[submitAttempt] exam calculation failed:", error);
  }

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

  // Store WordResult / CharacterResult / TypingAnalytics first so the
  // TypingResult is only ever created with valid detail references. All
  // writes are insert-once, so a retried submit is safe.
  let persisted;

  try {
    persisted = await persistDetailedResults({
      core,
      examType: exam.examType,
      examCode,
      language: examLanguage,
      attemptId: attempt._id,
      ownerId: isDemo ? null : authenticatedUserId,
      isDemo,
      expiresAt,
      elapsedSeconds: elapsed,
    });
  } catch (error) {
    // Express 4 does not catch async errors; without this the process dies.
    console.error("[submitAttempt] detail persistence failed:", error);
    return fail(
      res,
      500,
      `Failed to store detailed result: ${error?.message ?? "unknown error"}`,
    );
  }

  const analytics = persisted.analytics;

  let result;

  try {
    result = await TypingResult.create({
      _id: persisted.typingResultId,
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

      language: examLanguage,
      elapsedSeconds: elapsed,

      coreResult: buildStoredCoreResult(core),
      details: persisted.details,
      officialResult: examResult,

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

      metadata: {
        inputEvents: inputEventsInfo,
        specVersion: specification?.specVersion ?? null,
      },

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

  return ok(
    res,
    {
      result: buildSubmitResultPayload(result, attempt, {
        inputEventsFallback: inputEventsInfo,
        analyticsAvailable: analytics?.available ?? false,
      }),

      idempotent: false,
    },
    201,
  );
}

/**
 * =========================================================
 * GET RESULT (summary)
 * =========================================================
 */

export async function getResultSummary(req, res) {
  const attempt = req.typingAttempt;
  if (!attempt) return resultNotFound(res);

  const result = await findOwnedResult(
    attempt,
    userId(req),
    RESULT_SUMMARY_PROJECTION,
  );
  if (!result) return resultNotFound(res);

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

/**
 * =========================================================
 * GET RESULT FULL (everything in one call)
 * keystrokes, counting, mistakes, word, character, official result,
 * analytics + charts, error totals
 * =========================================================
 */

export async function getResultFull(req, res) {
  const attempt = req.typingAttempt;
  if (!attempt) return resultNotFound(res);

  const result = await findOwnedResult(
    attempt,
    userId(req),
    `${RESULT_SUMMARY_PROJECTION} analytics`,
  );
  if (!result) return resultNotFound(res);

  const [exam, passage, analytics] = await Promise.all([
    TypingExam.findById(attempt.examId).select("name code").lean(),
    TypingPassage.findById(attempt.passageId).select("title language").lean(),
    loadLegacyAnalytics(result.attemptId, null),
  ]);

  const summary = serializeCompactTypingResult(result, exam, passage, attempt);
  result.analytics = analytics;

  return ok(res, {
    result: {
      ...summary,
      coreResult: result.coreResult ?? null,
      officialResult: result.officialResult ?? null,
      analytics: buildTypingAnalyticsResponse(result),
    },
  });
}

/**
 * =========================================================
 * GET RESULT ANALYTICS
 * =========================================================
 */

export async function getStoredResultAnalytics(req, res) {
  const attempt = req.typingAttempt;
  if (!attempt) return resultNotFound(res);

  const result = await findOwnedResult(attempt, userId(req), "_id attemptId");
  if (!result) return resultNotFound(res);

  return ok(res, {
    attemptId: result.attemptId,
    resultId: result._id,
    analytics: await loadLegacyAnalytics(result.attemptId),
  });
}

export async function getResultAnalytics(req, res) {
  const attempt = req.typingAttempt;
  if (!attempt) return resultNotFound(res);

  const result = await findOwnedResult(
    attempt,
    userId(req),
    ANALYTICS_RESULT_PROJECTION,
  );
  if (!result) return resultNotFound(res);

  result.analytics = await loadLegacyAnalytics(result.attemptId, null);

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
  if (!attempt) return resultNotFound(res);

  const type = req.validatedQuery?.type ?? "incorrect";

  if (!["incorrect", "missing", "extra"].includes(type)) {
    return fail(res, 400, "Invalid result detail type.");
  }

  const { page, limit, skip } = getPagination(req.validatedQuery, {
    defaultLimit: 20,
  });

  const isDemo = attempt.isDemo === true;
  const ownerId = userId(req);

  const owned = await findOwnedResult(attempt, ownerId, "_id examType");
  if (!owned) return resultNotFound(res);

  // Error records live in WordResult / CharacterResult. WORD and HYBRID
  // exams return word and character records together.
  const [wordDocument, characterDocument] = await Promise.all([
    WordResult.findOne({ attemptId: attempt._id })
      .select(`errors.${type}`)
      .lean(),
    // CharacterResult.findOne({ attemptId: attempt._id })
    //   .select(`errors.${type}`)
    //   .lean(),
  ]);

  let result;

  if (wordDocument || characterDocument) {
    const byIndex = (a, b) => a.index - b.index;

    const toRecords = (document, unit) =>
      [...(document?.errors?.[type] ?? [])]
        .sort(byIndex)
        .map((item) => toDetailRecord(unit, type, item));

    const records = [
      ...toRecords(wordDocument, "WORD"),
      ...toRecords(characterDocument, "CHARACTER"),
    ];

    result = {
      total: records.length,
      records: records.slice(skip, skip + limit),
    };
  } else {
    // Results stored before detail documents existed.
    [result] = await TypingResult.aggregate(
      buildResultDetailsPipeline({
        attemptId: attempt._id,
        userId: isDemo ? null : ownerId,
        isDemo,
        type,
        skip,
        limit,
      }),
    );
  }

  if (!result) return resultNotFound(res);

  return ok(res, {
    attemptId: attempt._id,
    type,

    pagination: getPaginationMeta(page, limit, result.total),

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
    return resultNotFound(res);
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
