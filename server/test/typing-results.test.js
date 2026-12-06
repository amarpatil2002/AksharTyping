import test from "node:test";
import assert from "node:assert/strict";

import TypingResult from "../src/modules/akshar-ai-typing-module/models/TypingResult.js";
import TypingAttempt from "../src/modules/akshar-ai-typing-module/models/TypingAttempt.js";
import TypingPassage from "../src/modules/akshar-ai-typing-module/models/TypingPassage.js";
import TypingExam from "../src/modules/akshar-ai-typing-module/models/TypingExam.js";
import User from "../src/models/User.js";
import {
  buildResultDetailsPipeline,
  buildTypingAnalyticsResponse,
  buildCalculationUser,
  finalizePerformanceTimeline,
  getResultAnalytics,
  getResultDetails,
  getResultSummary,
  getStoredResultAnalytics,
  serializeCompactTypingResult,
  startAttempt,
  submitAttempt,
} from "../src/modules/akshar-ai-typing-module/controllers/user.controller.js";
import {
  resultDetailsQuery,
  startAttemptBody,
  submitAttemptBody,
} from "../src/modules/akshar-ai-typing-module/validators/user.validation.js";
import {
  calculateCoreResultByType,
  calculateExamResult,
} from "../src/modules/akshar-ai-typing-module/engines/examCalculation.engine.js";
import { TYPING_EXAM_IDS } from "../src/modules/akshar-ai-typing-module/config/examIds.js";
import {
  calculateWordResult,
} from "../src/modules/akshar-ai-typing-module/engines/wordResult.engine.js";
import {
  calculateCharacterResult,
} from "../src/modules/akshar-ai-typing-module/engines/characterResult.engine.js";
import {
  calculateHybridResult,
} from "../src/modules/akshar-ai-typing-module/engines/hybridResult.engine.js";
import { cleanupExpiredDemoAttempts } from "../src/jobs/demoCleanup.job.js";
import { authorizeAttemptAccess, hashGuestAccessToken } from "../src/middleware/attemptAccess.js";

const snapshots = [
  { elapsedSeconds: 30, typedText: "alpha beta" },
  { elapsedSeconds: 90, typedText: "alpha beta gamma delta" },
  { elapsedSeconds: 100, typedText: "alpha beta gamma delta epsilon" },
];

test("WORD timeline uses actual snapshot intervals and the final partial interval", () => {
  const result = calculateCoreResultByType({
    examCode: "BHC_JUNIOR_CLERK_ENGLISH",
    examType: "WORD",
    language: "english",
    expectedText: "alpha beta gamma delta epsilon",
    typedText: "alpha beta gamma delta epsilon",
    elapsedSeconds: 100,
    performanceTimeline: snapshots,
  });

  assert.deepEqual(
    result.word.performanceTimeline.map(({ intervalSeconds, grossWpm, correctWpm, accuracy }) => ({
      intervalSeconds,
      grossWpm,
      correctWpm,
      accuracy,
    })),
    [
      { intervalSeconds: 30, grossWpm: 4, correctWpm: 4, accuracy: 100 },
      { intervalSeconds: 60, grossWpm: 2, correctWpm: 2, accuracy: 100 },
      { intervalSeconds: 10, grossWpm: 6, correctWpm: 6, accuracy: 100 },
    ],
  );
  assert.equal(result.word.performanceSummary.highestWpm, 6);
  assert.equal(result.word.performanceSummary.averageWpm, 3);
});

test("WORD result calculation remains unchanged when analytics are omitted", () => {
  const result = calculateCoreResultByType({
    examCode: "BHC_JUNIOR_CLERK_ENGLISH",
    examType: "WORD",
    language: "english",
    expectedText: "alpha beta",
    typedText: "alpha beta",
    elapsedSeconds: 60,
  });

  assert.equal(result.word.correctWords, 2);
  assert.equal(result.word.correctWpm, 2);
  assert.equal("performanceTimeline" in result.word, false);
});

test("core calculation selects by examCode and remains independent of user context", () => {
  const result = calculateCoreResultByType({
    examCode: TYPING_EXAM_IDS.BHC_JUNIOR_CLERK_ENGLISH,
    examType: "WORD",
    language: "english",
    expectedText: "alpha beta",
    typedText: "alpha beta",
    elapsedSeconds: 60,
    user: { categoryGroup: "RESERVED" },
  });

  assert.equal(result.word.correctWords, 2);
  assert.equal("user" in result, false);
});

test("exam dispatcher sends user context to MPSC and reports examCode", () => {
  const coreResult = {
    word: {
      expectedWords: 100,
      typedWords: 100,
      correctWords: 90,
      incorrectWords: 10,
      missingWords: 0,
      extraWords: 0,
      // The exam engine must use this core metric, not infer speed from
      // typed word counts and a configured duration.
      grossWpm: 41,
      correctWpm: 90,
      accuracy: 90,
    },
  };

  const open = calculateExamResult({
    examCode: TYPING_EXAM_IDS.MPSC_GROUP_C_CLERK_TYPIST_ENGLISH,
    coreResult,
    user: { categoryGroup: "OPEN" },
  });
  const reserved = calculateExamResult({
    examCode: TYPING_EXAM_IDS.MPSC_GROUP_C_CLERK_TYPIST_ENGLISH,
    coreResult,
    user: { categoryGroup: "RESERVED" },
  });

  assert.equal(open.errors.allowedPercentage, 7);
  assert.equal(open.errors.allowedCount, 7);
  assert.equal(open.speed.value, 41);
  assert.equal(open.test.categoryGroup, "OPEN");
  assert.equal(reserved.errors.allowedPercentage, 10);
  assert.equal(reserved.errors.allowedCount, 10);
  assert.equal(reserved.errors.passed, true);
  assert.equal(reserved.test.categoryGroup, "RESERVED");
  assert.equal(open.examCode, TYPING_EXAM_IDS.MPSC_GROUP_C_CLERK_TYPIST_ENGLISH);
  assert.equal("engineId" in open, false);
});

test("BHC, RSSB, and SSC continue to calculate through the generic dispatcher", () => {
  const cases = [
    [TYPING_EXAM_IDS.BHC_JUNIOR_CLERK_ENGLISH, "BOMBAY_HIGH_COURT"],
    [TYPING_EXAM_IDS.RSSB_LDC_JUNIOR_ASSISTANT_ENGLISH, "RSSB"],
    [TYPING_EXAM_IDS.SSC_CHSL_LDC_JSA_ENGLISH, "SSC"],
  ];

  for (const [examCode, authority] of cases) {
    const core = calculateCoreResultByType({
      examCode,
      examType: "WORD",
      language: "english",
      expectedText: "one two three four five six seven eight nine ten",
      typedText: "one two three four five six seven eight nine ten",
      elapsedSeconds: 600,
    });
    const result = calculateExamResult({
      examCode,
      coreResult: core,
      user: null,
    });

    assert.equal(result.authority, authority);
    assert.equal(result.examCode, examCode);
    assert.equal("engineId" in result, false);
  }
});

test("start attempt request cannot supply a candidate category", () => {
  const request = {
    examId: "507f1f77bcf86cd799439011",
    passageId: "507f1f77bcf86cd799439012",
    categoryGroup: "RESERVED",
  };

  assert.equal(startAttemptBody.safeParse(request).success, false);
  assert.equal(
    submitAttemptBody.safeParse({
      submissionId: "sub-1",
      typedText: "sample",
      categoryGroup: "RESERVED",
    }).success,
    false,
  );
});

test("calculation user is a safe profile and keeps the attempt category snapshot", () => {
  const profile = {
    _id: "user-1",
    name: "Candidate",
    email: "candidate@example.test",
    emailVerified: true,
    avatarUrl: null,
    role: "user",
    status: "active",
    categoryGroup: "OPEN",
    lastLoginAt: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    password: "secret",
    resetToken: "secret-token",
  };

  const calculationUser = buildCalculationUser({
    isDemo: false,
    profile,
    categorySnapshot: "RESERVED",
  });

  assert.equal(calculationUser.categoryGroup, "RESERVED");
  assert.equal("password" in calculationUser, false);
  assert.equal("resetToken" in calculationUser, false);
  assert.equal(profile.categoryGroup, "OPEN");
  assert.equal(buildCalculationUser({ isDemo: true, profile }), null);
});

test("compact result keeps summary fields and omits full error arrays", () => {
  const compact = serializeCompactTypingResult(
    {
      _id: "result-1",
      attemptId: "attempt-1",
      examId: "exam-1",
      passageId: "passage-1",
      examType: "WORD",
      elapsedSeconds: 42,
      qualified: true,
      officialCalculationAvailable: false,
      officialCalculationReason: "Not officially verified.",
      createdAt: new Date(1000),
      coreResult: {
        word: {
          expectedWords: 3,
          typedWords: 3,
          correctWords: 2,
          incorrectWords: 1,
          missingWords: 1,
          extraWords: 1,
          accuracy: 66.67,
          grossWpm: 4.3,
          correctWpm: 2.9,
          errors: {
            incorrect: [{ expected: "a", typed: "b" }],
            missing: [{ word: "c" }],
            extra: [{ word: "x" }],
          },
        },
      },
      officialResult: {
        assessmentType: "QUALIFYING_ONLY",
        speed: { value: 2.9, unit: "WPM", required: 35, passed: false },
        errors: { count: 3, allowedCount: 0, passed: false },
        qualification: {
          passed: false,
          status: "NOT_QUALIFIED",
          reasons: ["MINIMUM_TYPING_SPEED_NOT_MET"],
        },
      },
    },
    { _id: "exam-1", name: "Typing Exam", code: "EXAM_1" },
    { title: "Passage One", language: "english" },
    { submittedAt: new Date(2000) },
  );

  assert.equal(compact.resultId, "result-1");
  assert.equal(compact.exam.name, "Typing Exam");
  assert.equal(compact.exam.code, "EXAM_1");
  assert.equal(compact.passage.title, "Passage One");
  assert.equal(compact.coreMetrics.word.correctWpm, 2.9);
  assert.equal(compact.summary.words.correct, 2);
  assert.equal(compact.summary.errors.incorrect.total, 1);
  assert.equal(compact.qualification.criteria.speed.required, 35);
  assert.equal("marks" in compact, false);
  assert.equal("coreResult" in compact, false);
  assert.equal(JSON.stringify(compact).includes('"expected":"a"'), false);
});

test("compact character and hybrid results expose the right metric units", () => {
  const character = serializeCompactTypingResult(
    {
      examType: "CHARACTER",
      coreResult: {
        character: {
          expectedCharacters: 5,
          typedCharacters: 5,
          correctCharacters: 4,
          incorrectCharacters: 1,
          missingCharacters: 1,
          extraCharacters: 1,
          accuracy: 80,
          grossCpm: 10,
          correctCpm: 8,
        },
      },
      officialResult: { assessmentType: "QUALIFYING_ONLY" },
    },
    {},
    {},
    {},
  );
  const hybrid = serializeCompactTypingResult(
    {
      examType: "HYBRID",
      coreResult: {
        word: { expectedWords: 1, typedWords: 1, correctWords: 1 },
        character: { expectedCharacters: 4, typedCharacters: 4, correctCharacters: 4 },
      },
      officialResult: { assessmentType: "QUALIFYING_ONLY" },
    },
    {},
    {},
    {},
  );

  assert.equal(character.coreMetrics.character.correctCpm, 8);
  assert.equal("word" in character.coreMetrics, false);
  assert.equal(hybrid.summary.words.correct, 1);
  assert.equal(hybrid.summary.characters.correct, 4);
});

test("analytics response uses persisted timeline and excludes comparison arrays", () => {
  const payload = buildTypingAnalyticsResponse({
    _id: "result-1",
    attemptId: "attempt-1",
    examId: "exam-1",
    examType: "HYBRID",
    elapsedSeconds: 90,
    coreResult: {
      word: {
        expectedWords: 10,
        typedWords: 9,
        correctWords: 8,
        incorrectWords: 1,
        missingWords: 1,
        extraWords: 0,
        accuracy: 80,
        grossWpm: 6,
        correctWpm: 5.3,
        errors: { missing: [{ word: "private detail" }] },
      },
      character: {
        expectedCharacters: 40,
        typedCharacters: 38,
        correctCharacters: 36,
        incorrectCharacters: 2,
        missingCharacters: 2,
        extraCharacters: 0,
        accuracy: 90,
        grossCpm: 25,
        correctCpm: 24,
        errors: { missing: [{ character: "x" }] },
      },
    },
    analytics: {
      available: true,
      metricType: "WPM_AND_CPM",
      intervalSeconds: 60,
      highestWpm: 7,
      averageWpm: 6,
      highestCpm: 27,
      averageCpm: 25,
      speedTimeline: [
        { interval: 1, grossWpm: 5, grossCpm: 24, wordAccuracy: 75, characterAccuracy: 88, typedWords: 5 },
        { interval: 2, grossWpm: 7, grossCpm: 27, wordAccuracy: 80, characterAccuracy: 90, typedWords: 4 },
      ],
    },
  });

  assert.equal(payload.analytics.lowestWpm, 5);
  assert.equal(payload.analytics.lowestCpm, 24);
  assert.equal(payload.summary.errors.missing.total, 3);
  assert.equal(payload.analytics.speedTimeline.length, 2);
  assert.equal(payload.insights.accuracyTrend, "IMPROVING");
  assert.equal(JSON.stringify(payload).includes("private detail"), false);
});

test("analytics API reads an owned result with an error-free projection", async (t) => {
  const record = {
    _id: "result-1",
    attemptId: "507f1f77bcf86cd799439011",
    examId: "exam-1",
    examType: "WORD",
    elapsedSeconds: 60,
    coreResult: { word: { expectedWords: 1, typedWords: 1, correctWords: 1 } },
    analytics: { available: false, speedTimeline: [] },
  };
  let filter;
  let projection;
  t.mock.method(TypingResult, "findOne", (query) => {
    filter = query;
    return {
      select(value) { projection = value; return this; },
      lean: async () => record,
    };
  });
  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };

  await getResultAnalytics(
    {
      validatedParams: { attemptId: record.attemptId },
      typingAttempt: { isDemo: false, userId: "507f1f77bcf86cd799439012" },
      user: { id: "507f1f77bcf86cd799439012" },
    },
    response,
  );

  assert.equal(filter.userId, "507f1f77bcf86cd799439012");
  assert.equal(filter.isDemo, false);
  assert.equal(projection.includes("coreResult.word.errors"), false);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.analytics.attemptId, record.attemptId);
  assert.equal(response.body.data.analytics.summary.words.correct, 1);
});

test("split result summary returns persisted metrics without comparison arrays", async (t) => {
  const attemptId = "507f1f77bcf86cd799439011";
  const userId = "507f1f77bcf86cd799439012";
  const stored = {
    _id: "result-summary",
    attemptId,
    examId: "exam-1",
    passageId: "passage-1",
    examType: "WORD",
    language: "english",
    elapsedSeconds: 60,
    qualified: true,
    officialCalculationAvailable: true,
    officialResult: {
      assessmentType: "MARKS_AND_SPEED",
      marks: { obtained: 10, maximum: 20 },
      speed: { value: 40, unit: "WPM", required: 35, passed: true },
      qualification: { passed: true, status: "QUALIFIED", reasons: [] },
      errors: { count: 1, allowedCount: 2, passed: true },
    },
    coreResult: {
      word: {
        expectedWords: 10, typedWords: 9, correctWords: 8,
        incorrectWords: 1, missingWords: 2, extraWords: 1,
        accuracy: 80, grossWpm: 9, correctWpm: 8,
        errors: { incorrect: [{ expected: "x", typed: "y" }] },
      },
    },
  };
  t.mock.method(TypingResult, "findOne", () => ({
    select() { return this; }, lean: async () => stored,
  }));
  t.mock.method(TypingExam, "findById", () => ({
    select() { return this; }, lean: async () => ({ _id: "exam-1", name: "Exam", code: "EXAM" }),
  }));
  t.mock.method(TypingPassage, "findById", () => ({
    select() { return this; }, lean: async () => ({ _id: "passage-1", title: "Passage", language: "english" }),
  }));
  const response = {
    statusCode: null, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };

  await getResultSummary({
    typingAttempt: {
      _id: attemptId, id: attemptId, userId, isDemo: false, examId: "exam-1",
      passageId: "passage-1", status: "SUBMITTED", startedAt: new Date(0),
      submittedAt: new Date(60_000),
    },
    user: { id: userId },
  }, response);

  const result = response.body.data.result;
  assert.equal(response.statusCode, 200);
  assert.equal(result.coreMetrics.word.correctWpm, 8);
  assert.equal(result.summary.words.correct, 8);
  assert.equal(result.marks.obtained, 10);
  assert.equal(result.qualification.passed, true);
  assert.equal(result.examPolicy.assessmentType, "MARKS_AND_SPEED");
  assert.equal("coreResult" in result, false);
  assert.equal(JSON.stringify(result).includes('"expected":"x"'), false);
});

test("split analytics API returns the persisted analytics object", async (t) => {
  const persistedAnalytics = {
    available: true,
    metricType: "WPM",
    intervalSeconds: 60,
    speedTimeline: [{ interval: 1, grossWpm: 20 }],
    highestWpm: 20,
    averageWpm: 20,
    averageAccuracy: 96,
  };
  t.mock.method(TypingResult, "findOne", () => ({
    select() { return this; },
    lean: async () => ({ _id: "result-1", attemptId: "attempt-1", analytics: persistedAnalytics }),
  }));
  const response = {
    statusCode: null, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await getStoredResultAnalytics({
    typingAttempt: { _id: "attempt-1", isDemo: true, userId: null },
  }, response);
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.data.analytics, persistedAnalytics);
});

test("details API aggregates only the requested error type and paginates it", async (t) => {
  const attemptId = "507f1f77bcf86cd799439011";
  const userId = "507f1f77bcf86cd799439012";
  const pipeline = buildResultDetailsPipeline({
    attemptId: { toString: () => attemptId },
    userId: { toString: () => userId },
    type: "missing",
    skip: 50,
    limit: 50,
  });
  assert.equal(pipeline[0].$match.isDemo, false);
  const detailProjection = pipeline[1].$project.records.$concatArrays;
  assert.equal(detailProjection[0].$map.input.$ifNull[0], "$coreResult.word.errors.missing");
  assert.equal(detailProjection[1].$map.input.$ifNull[0], "$coreResult.character.errors.missing");
  assert.equal(pipeline[2].$project.records.$slice[1], 50);

  const hybridPipeline = buildResultDetailsPipeline({
    attemptId: "attempt-hybrid", userId: "user-hybrid", type: "incorrect", skip: 0, limit: 20,
  });
  const hybridInputs = hybridPipeline[1].$project.records.$concatArrays;
  assert.equal(
    hybridInputs[0].$map.input.$ifNull[1].$ifNull[0],
    "$coreResult.hybrid.word.errors.incorrect",
  );
  assert.equal(
    hybridInputs[1].$map.input.$ifNull[1].$ifNull[0],
    "$coreResult.hybrid.character.errors.incorrect",
  );

  let capturedPipeline;
  t.mock.method(TypingResult, "aggregate", async (value) => {
    capturedPipeline = value;
    return [{ _id: "result-1", attemptId, examType: "WORD", total: 60, records: [{ unit: "WORD", type: "missing", index: 51 }] }];
  });
  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };

  await getResultDetails(
    {
      validatedParams: { attemptId },
      validatedQuery: { page: 2, limit: 50, type: "missing" },
      typingAttempt: { _id: attemptId, isDemo: false, userId },
      user: { id: userId },
    },
    response,
  );

  assert.ok(capturedPipeline);
  assert.equal(String(capturedPipeline[0].$match.attemptId), attemptId);
  assert.equal(String(capturedPipeline[0].$match.userId), userId);
  assert.equal(capturedPipeline[0].$match.isDemo, false);
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.pagination.total, 60);
  assert.equal(response.body.data.pagination.hasPreviousPage, true);
});

test("guest result cookie remains until the final detail page, then is revoked", async (t) => {
  let saveCalls = 0;
  const attempt = {
    id: "guest-attempt",
    _id: "507f1f77bcf86cd799439011",
    isDemo: true,
    userId: null,
    guestAccessTokenHash: "stored-hash",
    save: async () => { saveCalls += 1; },
  };
  t.mock.method(TypingResult, "aggregate", async () => [
    { total: 5, records: [{ index: 1 }] },
  ]);
  const makeResponse = () => ({
    statusCode: null,
    clearedCookie: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    clearCookie(name) { this.clearedCookie = name; },
  });

  const firstPageResponse = makeResponse();
  await getResultDetails({
    typingAttempt: attempt,
    validatedQuery: { page: 1, limit: 2, type: "incorrect" },
    user: null,
  }, firstPageResponse);
  assert.equal(firstPageResponse.clearedCookie, null);
  assert.equal(saveCalls, 0);

  const finalPageResponse = makeResponse();
  await getResultDetails({
    typingAttempt: attempt,
    validatedQuery: { page: 3, limit: 2, type: "incorrect" },
    user: null,
  }, finalPageResponse);
  assert.equal(finalPageResponse.clearedCookie, "typing_guest_guest-attempt");
  assert.equal(attempt.guestAccessTokenHash, null);
  assert.equal(saveCalls, 1);
});

test("details pagination validation enforces category and page-size bounds", () => {
  assert.equal(resultDetailsQuery.safeParse({}).success, true);
  assert.equal(resultDetailsQuery.safeParse({ page: "0" }).success, false);
  assert.equal(resultDetailsQuery.safeParse({ limit: "101" }).success, false);
  assert.equal(resultDetailsQuery.safeParse({ type: "all" }).success, false);
});

test("demo cleanup deletes expired results before attempts in bounded batches", async (t) => {
  const calls = [];
  let batches = 0;
  t.mock.method(TypingAttempt, "find", (query) => {
    calls.push(["find", query]);
    batches += 1;
    return {
      select() { return this; }, sort() { return this; }, limit() { return this; },
      lean: async () => batches === 1 ? [{ _id: "attempt-1" }] : [],
    };
  });
  t.mock.method(TypingResult, "deleteMany", async (query) => {
    calls.push(["results", query]);
    return { deletedCount: 1 };
  });
  t.mock.method(TypingAttempt, "deleteMany", async (query) => {
    calls.push(["attempts", query]);
    return { deletedCount: 1 };
  });

  const now = new Date("2026-01-01T00:00:00Z");
  const deleted = await cleanupExpiredDemoAttempts({ now, batchSize: 25 });

  assert.deepEqual(deleted, { deletedAttempts: 1, deletedResults: 1 });
  assert.deepEqual(calls.map(([kind]) => kind), ["find", "results", "attempts", "find"]);
  assert.deepEqual(calls[0][1], { isDemo: true, expiresAt: { $lte: now } });
  assert.deepEqual(calls[1][1], {
    attemptId: { $in: ["attempt-1"] }, isDemo: true, expiresAt: { $lte: now },
  });
  assert.deepEqual(calls[2][1], {
    _id: { $in: ["attempt-1"] }, isDemo: true, expiresAt: { $lte: now },
  });
});

test("demo attempt creation records its demo status for scoped cleanup", async (t) => {
  const exam = {
    _id: "exam-demo",
    id: "exam-demo",
    language: "english",
    durationSeconds: 600,
  };
  const passage = {
    _id: "passage-demo",
    id: "passage-demo",
    examId: "exam-demo",
    language: "english",
    title: "Demo Passage",
    text: "alpha beta",
    guestAccess: true,
    status: "ACTIVE",
  };
  let attemptInput;
  t.mock.method(TypingExam, "findOne", async () => exam);
  t.mock.method(TypingPassage, "findOne", async () => passage);
  t.mock.method(TypingAttempt, "create", async (value) => {
    attemptInput = value;
    return { id: "attempt-demo" };
  });
  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };

  await startAttempt(
    {
      validatedBody: { examId: "exam-demo", passageId: "passage-demo" },
      isDemo: true,
      user: { id: "signed-in-user" },
    },
    response,
  );

  assert.equal(response.statusCode, 201);
  assert.equal(response.body.data.isDemo, true);
  assert.equal(attemptInput.isDemo, true);
  assert.equal(attemptInput.userId, "signed-in-user");
  assert.equal(attemptInput.guestAccessTokenHash, null);
  assert.ok(attemptInput.expiresAt instanceof Date);
});

test("anonymous demo start returns a one-time token and stores only its hash", async (t) => {
  const exam = {
    _id: "exam-demo", id: "exam-demo", language: "english", durationSeconds: 600,
  };
  const passage = {
    _id: "passage-demo", id: "passage-demo", examId: "exam-demo",
    language: "english", title: "Demo Passage", text: "alpha beta",
    guestAccess: true, status: "ACTIVE",
  };
  let attemptInput;
  t.mock.method(TypingExam, "findOne", async () => exam);
  t.mock.method(TypingPassage, "findOne", async () => passage);
  t.mock.method(TypingAttempt, "create", async (value) => {
    attemptInput = value;
    return { id: "attempt-guest" };
  });
  let cookieToken;
  const response = {
    statusCode: null, body: null,
    cookie(_name, value) { cookieToken = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };

  await startAttempt({
    validatedBody: { examId: "exam-demo", passageId: "passage-demo" },
    isDemo: true,
    user: null,
  }, response);

  const token = cookieToken;
  assert.equal(response.statusCode, 201);
  assert.equal(typeof token, "string");
  assert.equal(token.length, 43);
  assert.equal("guestAccessToken" in response.body.data, false);
  assert.equal(response.body.data.isDemo, true);
  assert.equal(attemptInput.isDemo, true);
  assert.equal(attemptInput.userId, null);
  assert.equal(attemptInput.guestAccessTokenHash, hashGuestAccessToken(token));
  assert.notEqual(attemptInput.guestAccessTokenHash, token);
});

test("attempt access requires the guest token and rejects expired demos", async (t) => {
  const token = "one-time-demo-token";
  const attempt = {
    id: "attempt-guest",
    isDemo: true,
    userId: null,
    expiresAt: new Date(Date.now() + 60_000),
    guestAccessTokenHash: hashGuestAccessToken(token),
  };
  t.mock.method(TypingAttempt, "findById", () => ({
    select: async () => attempt,
  }));
  const responseFor = () => ({
    statusCode: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  });
  const call = async (res, cookieValue) => {
    let continued = false;
    await authorizeAttemptAccess(
      {
        validatedParams: { attemptId: "attempt-guest" },
        cookies: cookieValue
          ? { ["typing_guest_attempt-guest"]: cookieValue }
          : {},
      },
      res,
      () => { continued = true; },
    );
    return continued;
  };

  const missing = responseFor();
  assert.equal(await call(missing), false);
  assert.equal(missing.statusCode, 404);

  const invalid = responseFor();
  assert.equal(await call(invalid, "wrong-token"), false);
  assert.equal(invalid.statusCode, 404);

  const valid = responseFor();
  assert.equal(await call(valid, token), true);

  attempt.expiresAt = new Date(Date.now() - 1);
  const expired = responseFor();
  assert.equal(await call(expired, token), false);
  assert.equal(expired.statusCode, 404);
});

test("attempt access authorizes matching JWT owners and rejects guests on actual attempts", async (t) => {
  let storedAttempt;
  t.mock.method(TypingAttempt, "findById", () => ({
    select: async () => storedAttempt,
  }));
  const authorize = async (user) => {
    let continued = false;
    const response = {
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    };
    await authorizeAttemptAccess({
      validatedParams: { attemptId: "attempt-1" },
      user,
      cookies: {},
    }, response, () => { continued = true; });
    return { continued, response };
  };

  storedAttempt = { isDemo: true, userId: "user-1", expiresAt: new Date(Date.now() + 60_000) };
  assert.equal((await authorize({ id: "user-1" })).continued, true);
  assert.equal((await authorize({ id: "user-2" })).response.statusCode, 404);

  storedAttempt = { isDemo: false, userId: "user-1" };
  assert.equal((await authorize({ id: "user-1" })).continued, true);
  assert.equal((await authorize(null)).response.statusCode, 404);
});

test("CHARACTER timeline returns CPM and character counts", () => {
  const result = calculateCharacterResult({
    expectedText: "abcdef",
    typedText: "abcdef",
    elapsedSeconds: 80,
    performanceTimeline: [
      { elapsedSeconds: 20, typedText: "abc" },
      { elapsedSeconds: 50, typedText: "abcde" },
      { elapsedSeconds: 80, typedText: "abcdef" },
    ],
  });

  assert.deepEqual(
    result.performanceTimeline.map(({ typedCharacters, grossCpm, correctCpm }) => ({
      typedCharacters,
      grossCpm,
      correctCpm,
    })),
    [
      { typedCharacters: 3, grossCpm: 9, correctCpm: 9 },
      { typedCharacters: 2, grossCpm: 4, correctCpm: 4 },
      { typedCharacters: 1, grossCpm: 2, correctCpm: 2 },
    ],
  );
  assert.equal(result.performanceSummary.highestCpm, 9);
});

test("HYBRID timeline returns both WPM and CPM metrics", () => {
  const result = calculateHybridResult({
    expectedText: "alpha beta",
    typedText: "alpha beta",
    elapsedSeconds: 60,
    performanceTimeline: [{ elapsedSeconds: 60, typedText: "alpha beta" }],
  });

  assert.equal(result.word.performanceTimeline[0].grossWpm, 2);
  assert.equal(result.character.performanceTimeline[0].grossCpm, 10);
  assert.equal(result.word.performanceSummary.highestWpm, 2);
  assert.equal(result.character.performanceSummary.highestCpm, 10);
});

test("timeline validation accepts missing or empty analytics and rejects invalid snapshots", () => {
  const base = { submissionId: "sub-1", typedText: "alpha" };

  assert.equal(submitAttemptBody.safeParse(base).success, true);
  assert.equal(
    submitAttemptBody.safeParse({ ...base, performanceTimeline: [] }).success,
    true,
  );
  assert.equal(
    submitAttemptBody.safeParse({
      ...base,
      performanceTimeline: [{ elapsedSeconds: 1, typedText: "alpha" }],
    }).success,
    true,
  );

  for (const performanceTimeline of [
    [{ elapsedSeconds: 0, typedText: "" }],
    [{ elapsedSeconds: -1, typedText: "" }],
    [{ elapsedSeconds: 1, typedText: 12 }],
    [
      { elapsedSeconds: 2, typedText: "a" },
      { elapsedSeconds: 2, typedText: "ab" },
    ],
    [
      { elapsedSeconds: 2, typedText: "a" },
      { elapsedSeconds: 1, typedText: "ab" },
    ],
  ]) {
    assert.equal(
      submitAttemptBody.safeParse({ ...base, performanceTimeline }).success,
      false,
    );
  }
});

test("final snapshot uses authoritative submitted text without duplicating its timestamp", () => {
  assert.equal(finalizePerformanceTimeline(undefined, "final", 10), null);
  assert.deepEqual(finalizePerformanceTimeline([], "final", 10), [
    { elapsedSeconds: 10, typedText: "final" },
  ]);
  assert.deepEqual(
    finalizePerformanceTimeline(
      [{ elapsedSeconds: 10, typedText: "partial" }],
      "final",
      10,
    ),
    [{ elapsedSeconds: 10, typedText: "final" }],
  );
  assert.deepEqual(
    finalizePerformanceTimeline(
      [{ elapsedSeconds: 8, typedText: "partial" }],
      "final",
      10,
    ),
    [
      { elapsedSeconds: 8, typedText: "partial" },
      { elapsedSeconds: 10, typedText: "final" },
    ],
  );
  assert.throws(
    () =>
      finalizePerformanceTimeline(
        [{ elapsedSeconds: 11, typedText: "late" }],
        "final",
        10,
      ),
    RangeError,
  );
});

test("calculated analytics fit the existing TypingResult schema without raw snapshots", () => {
  const result = new TypingResult({
    elapsedSeconds: 123,
    analytics: {
      available: true,
      intervalSeconds: 60,
      metricType: "WPM_AND_CPM",
      speedTimeline: [
        {
          minute: 1,
          interval: 1,
          startSeconds: 0,
          endSeconds: 60,
          intervalSeconds: 60,
          typedWords: 35,
          correctWords: 32,
          grossWpm: 35,
          correctWpm: 32,
          wordAccuracy: 91.43,
          typedCharacters: 210,
          correctCharacters: 200,
          grossCpm: 210,
          correctCpm: 200,
          characterAccuracy: 95.24,
        },
      ],
      highestWpm: 35,
      averageWpm: 35,
      highestCpm: 210,
      averageCpm: 210,
    },
  });

  assert.equal(result.analytics.validateSync(), undefined);
  assert.equal(result.elapsedSeconds, 123);
  assert.equal("typedText" in result.analytics.speedTimeline[0].toObject(), false);
});

test("idempotent submission returns the existing result without creating another", async (t) => {
  const attempt = {
    _id: "attempt-1",
    userId: "user-1",
    passageId: "passage-1",
    examId: "exam-1",
    status: "SUBMITTED",
    categoryGroup: null,
    isDemo: false,
  };
  const existingResult = {
    _id: "result-1",
    attemptId: "attempt-1",
    userId: "user-1",
    examId: "exam-1",
    passageId: "passage-1",
    examType: "WORD",
    language: "english",
    elapsedSeconds: 30,
    createdAt: new Date(1000),
    qualified: true,
    officialCalculationAvailable: false,
    coreResult: {
      word: {
        expectedWords: 1,
        typedWords: 1,
        correctWords: 1,
        incorrectWords: 0,
        missingWords: 0,
        extraWords: 0,
        errors: { incorrect: [], missing: [], extra: [] },
      },
    },
    officialResult: {
      examCode: "BHC_JUNIOR_CLERK_ENGLISH",
      exam: "BHC Clerk",
      assessmentType: "MARKS_AND_SPEED",
      marks: { obtained: 10, maximum: 20, passed: true },
      speed: { value: 40, unit: "WPM", required: 40, passed: true },
      qualification: { passed: true, status: "QUALIFIED", reasons: [] },
    },
    analytics: { available: false, intervalSeconds: 60, speedTimeline: [] },
  };

  t.mock.method(TypingAttempt, "findById", async () => attempt);
  t.mock.method(TypingPassage, "findOne", () => ({
    select() { return this; },
    lean: async () => ({ guestAccess: false, title: "Passage", language: "english" }),
  }));
  t.mock.method(TypingResult, "findOne", () => ({
    select() { return this; },
    lean: async () => existingResult,
  }));
  t.mock.method(TypingExam, "findById", () => ({
    select() { return this; },
    lean: async () => ({ _id: "exam-1", name: "BHC Clerk", code: "BHC_JUNIOR_CLERK_ENGLISH" }),
  }));
  let createCalls = 0;
  t.mock.method(TypingResult, "create", async () => {
    createCalls += 1;
    return existingResult;
  });

  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };

  await submitAttempt(
    {
      validatedParams: { attemptId: "attempt-1" },
      typingAttempt: attempt,
      validatedBody: {
        submissionId: "sub-retry",
        typedText: "alpha",
      },
      user: { id: "user-1" },
    },
    response,
  );

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.data.idempotent, true);
  assert.ok(response.body.data.result);
  assert.equal(createCalls, 0);
});

test("regular submission persists the full result and returns a compact response", async (t) => {
  const attemptId = "507f1f77bcf86cd799439011";
  const userId = "507f1f77bcf86cd799439012";
  const examId = "507f1f77bcf86cd799439013";
  const passageId = "507f1f77bcf86cd799439014";
  const attempt = {
    _id: attemptId,
    userId,
    examId,
    passageId,
    originalText: "alpha beta gamma",
    typedText: "",
    startedAt: new Date(Date.now() - 600000),
    status: "STARTED",
    save: async () => {},
  };
  const exam = {
    _id: examId,
    name: "BHC Clerk",
    code: TYPING_EXAM_IDS.BHC_JUNIOR_CLERK_ENGLISH,
    examType: "WORD",
    language: "english",
    durationSeconds: 600,
  };
  let persisted;
  t.mock.method(TypingAttempt, "findById", async () => attempt);
  t.mock.method(TypingPassage, "findOne", () => ({
    select() { return this; },
    lean: async () => ({ guestAccess: false, title: "Demo Passage", language: "english" }),
  }));
  t.mock.method(TypingExam, "findById", async () => exam);
  t.mock.method(User, "findById", () => ({
    select() { return this; },
    lean: async () => ({
      _id: userId,
      name: "Candidate",
      email: "candidate@example.test",
      emailVerified: true,
      role: "user",
      status: "active",
      categoryGroup: "OPEN",
    }),
  }));
  t.mock.method(TypingResult, "create", async (value) => {
    persisted = value;
    return new TypingResult({ ...value, _id: "507f1f77bcf86cd799439015" });
  });

  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await submitAttempt(
    {
      validatedParams: { attemptId },
      typingAttempt: attempt,
      validatedBody: {
        submissionId: "regular-submit-1",
        typedText: "alpha beta gamma",
        performanceTimeline: [],
      },
      user: { id: userId },
    },
    response,
  );

  assert.equal(response.statusCode, 201);
  assert.ok(persisted.coreResult.word.errors);
  assert.equal(persisted.officialResult.examCode, exam.code);
  assert.equal(persisted.elapsedSeconds, 600);
  assert.equal(persisted.analytics.available, true);
  assert.equal(String(response.body.data.result.attemptId), attemptId);
  assert.equal(response.body.data.result.examResult.examCode, exam.code);
  assert.ok(response.body.data.result.coreResult.word.errors);
  assert.equal("officialResult" in response.body.data.result, false);
});

test("demo submission retains temporary result records until their expiry", async (t) => {
  const attemptId = "507f1f77bcf86cd799439021";
  const examId = "507f1f77bcf86cd799439022";
  const passageId = "507f1f77bcf86cd799439023";
  const attempt = {
    _id: attemptId,
    userId: null,
    examId,
    passageId,
    originalText: "alpha beta",
    typedText: "",
    startedAt: new Date(Date.now() - 600000),
    status: "STARTED",
    isDemo: true,
    expiresAt: new Date(Date.now() + 60_000),
    save: async () => {},
  };
  const exam = {
    _id: examId,
    name: "BHC Clerk",
    code: TYPING_EXAM_IDS.BHC_JUNIOR_CLERK_ENGLISH,
    examType: "WORD",
    language: "english",
    durationSeconds: 600,
  };
  let persisted;
  t.mock.method(TypingAttempt, "findById", async () => attempt);
  t.mock.method(TypingPassage, "findOne", () => ({
    select() { return this; },
    lean: async () => ({ guestAccess: true, title: "Demo", language: "english" }),
  }));
  t.mock.method(TypingExam, "findById", async () => exam);
  t.mock.method(TypingResult, "create", async (value) => {
    persisted = value;
    return new TypingResult({ ...value, _id: "507f1f77bcf86cd799439024" });
  });

  const response = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  await submitAttempt(
    {
      validatedParams: { attemptId },
      typingAttempt: attempt,
      validatedBody: { submissionId: "demo-submit-1", typedText: "alpha beta" },
      user: { id: "507f1f77bcf86cd799439025" },
    },
    response,
  );

  assert.equal(response.statusCode, 201);
  assert.equal(String(response.body.data.result.attemptId), attemptId);
  assert.equal(persisted.userId, null);
  assert.equal(persisted.isDemo, true);
  assert.ok(persisted.expiresAt instanceof Date);
  assert.equal(attempt.expiresAt.getTime(), persisted.expiresAt.getTime());
});
