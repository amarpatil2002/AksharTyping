import mongoose from "mongoose";
import { paginate } from "../../utils/pagination.js";

import TypingResult from "../typing-exam/models/TypingResult.js";
import WordResult from "../typing-exam/models/WordResult.js";
import CharacterResult from "../typing-exam/models/CharacterResult.js";
import TypingAnalytics from "../typing-exam/models/TypingAnalytics.js";
import TypingAttempt from "../typing-exam/models/TypingAttempt.js";

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */

const oid = (v) => new mongoose.Types.ObjectId(String(v));

const round = (n, d = 2) =>
  n == null || Number.isNaN(n) ? null : Number(Number(n).toFixed(d));

const isVerified = (doc) => doc?.metadata?.inputEvents?.status !== "REJECTED";

const typeCount = (v) => (v && typeof v === "object" ? v.count || 0 : v || 0);

function normaliseMissing(missing) {
  if (Array.isArray(missing)) {
    return {
      fromIndex: missing[0]?.index ?? null,
      count: missing.length,
      tailPreview: missing
        .slice(0, 25)
        .map((m) => m.word)
        .join(" "),
    };
  }

  return {
    fromIndex: missing?.fromIndex ?? null,
    count: missing?.count ?? 0,
    tailPreview: null,
  };
}

const avg = (arr) =>
  arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

/* ================================================================== *
 * 1. DASHBOARD
 * ================================================================== */

export const getDashboard = async (req, res) => {
  const userId = oid(req.user._id);

  // --------------------------------------------------
  // 1. Retrieve all authenticated non-demo results
  // --------------------------------------------------

  const docs = await TypingResult.aggregate([
    {
      $match: {
        userId,
        isDemo: { $ne: true },
      },
    },
    {
      $sort: { createdAt: -1 },
    },
    {
      $limit: 200,
    },
  ]);

  const n = docs.length;
  const latest = docs[0] || null;

  const qualifiedCount = docs.filter((d) => d.qualified === true).length;

  const unverifiedCount = docs.filter(
    (d) => d.metadata?.inputEvents?.status === "REJECTED",
  ).length;

  // --------------------------------------------------
  // 2. KPI calculations
  // --------------------------------------------------

  const kpis = {
    totalAttempts: n,

    averageNetSpeed: {
      value: round(avg(docs.map((d) => d.coreResult?.mistakes?.netWpm ?? 0))),
      unit: "WPM",
      latest: round(latest?.coreResult?.mistakes?.netWpm),
      target: latest?.officialResult?.speed?.required ?? null,
    },

    typedWordAccuracy: {
      value: round(avg(docs.map((d) => d.coreResult?.mistakes?.accuracy ?? 0))),
      latest: round(latest?.coreResult?.mistakes?.accuracy),
      attempts: n,
    },

    qualificationRate: {
      percentage: n ? round((qualifiedCount / n) * 100, 1) : 0,
      qualified: qualifiedCount,
      notQualified: n - qualifiedCount,
      total: n,
    },

    keystrokeSpeed: {
      value: round(
        avg(docs.map((d) => d.coreResult?.keystrokes?.grossKdph ?? 0)),
        0,
      ),
      unit: "KDPH",
      latestGross: round(latest?.coreResult?.keystrokes?.grossKdph, 0),
      keysPerWord: 5,
    },

    unverifiedCount,
  };

  // --------------------------------------------------
  // 3. Speed progression
  // --------------------------------------------------

  const speedProgression = docs
    .slice(0, 8)
    .reverse()
    .map((d) => ({
      resultId: d._id,
      date: d.createdAt,
      examType: d.examType,
      exam: d.officialResult?.exam ?? null,
      layout: d.coreResult?.keystrokes?.keyboardLayout ?? null,
      language: d.language,
      netWpm: d.coreResult?.mistakes?.netWpm ?? null,
      grossWpm: d.coreResult?.mistakes?.grossWpm ?? null,
      required: d.officialResult?.speed?.required ?? null,
      verificationStatus: d.metadata?.inputEvents?.status ?? "NOT_CHECKED",
    }));

  // --------------------------------------------------
  // 4. Qualification breakdown
  // --------------------------------------------------

  const qualificationBreakdown = {
    qualified: 0,
    failedSpeedOnly: 0,
    failedSpeedAndMarks: 0,
    failedMarksOnly: 0,
    other: 0,
  };

  docs.forEach((d) => {
    if (d.qualified === true) {
      qualificationBreakdown.qualified++;
      return;
    }

    const reasons = d.officialResult?.qualification?.reasons || [];

    const speed = reasons.includes("MINIMUM_SPEED_NOT_MET");
    const marks = reasons.includes("MINIMUM_PASSING_MARKS_NOT_MET");

    if (speed && marks) {
      qualificationBreakdown.failedSpeedAndMarks++;
    } else if (speed) {
      qualificationBreakdown.failedSpeedOnly++;
    } else if (marks) {
      qualificationBreakdown.failedMarksOnly++;
    } else {
      qualificationBreakdown.other++;
    }
  });

  // --------------------------------------------------
  // 5. Mistake types
  // --------------------------------------------------

  const mistakeTypes = {};

  docs.forEach((d) => {
    const byType = d.coreResult?.mistakes?.byType || {};

    Object.entries(byType).forEach(([key, value]) => {
      mistakeTypes[key] = (mistakeTypes[key] || 0) + typeCount(value);
    });
  });

  // --------------------------------------------------
  // 6. Accuracy comparison
  // --------------------------------------------------

  const accuracyComparison = docs
    .slice(0, 6)
    .reverse()
    .map((d) => ({
      resultId: d._id,
      date: d.createdAt,
      wordAccuracy: d.coreResult?.word?.accuracy ?? null,
      characterAccuracy: d.coreResult?.character?.accuracy ?? null,
      mistakeAccuracy: d.coreResult?.mistakes?.accuracy ?? null,
      keystrokeAccuracy: d.coreResult?.keystrokes?.keystrokeAccuracy ?? null,
    }));

  // --------------------------------------------------
  // 7. Exam and layout comparison
  // --------------------------------------------------

  const byExamMap = {};

  docs.forEach((d) => {
    const examCode = d.officialResult?.examCode || d.examType || "GENERAL";

    const layout = d.coreResult?.keystrokes?.keyboardLayout || "UNKNOWN";

    const key = `${examCode}|${layout}`;

    const group = (byExamMap[key] ||= {
      examCode,
      exam: d.officialResult?.exam ?? d.examType,
      layout,
      language: d.language,
      attempts: 0,
      qualified: 0,
      sumNet: 0,
      best: 0,
      required: d.officialResult?.speed?.required ?? null,
    });

    const net = d.coreResult?.mistakes?.netWpm ?? 0;

    group.attempts++;
    group.sumNet += net;
    group.best = Math.max(group.best, net);

    if (d.qualified === true) {
      group.qualified++;
    }
  });

  const examComparison = Object.values(byExamMap).map((g) => ({
    examCode: g.examCode,
    exam: g.exam,
    layout: g.layout,
    language: g.language,
    attempts: g.attempts,
    qualified: g.qualified,
    avgNetWpm: round(g.sumNet / g.attempts),
    bestNetWpm: round(g.best),
    requiredWpm: g.required,
  }));

  // --------------------------------------------------
  // 8. Activity analytics
  // --------------------------------------------------

  const lastFive = docs.slice(0, 5).reverse();

  const analyticsDocs = lastFive.length
    ? await TypingAnalytics.aggregate([
        {
          $match: {
            typingResultId: {
              $in: lastFive.map((d) => d._id),
            },
          },
        },
      ])
    : [];

  const analyticsMap = new Map(
    analyticsDocs.map((a) => [String(a.typingResultId), a]),
  );

  const activity = lastFive.map((d) => {
    const analytics = analyticsMap.get(String(d._id));
    const a = analytics?.activityAnalytics || {};

    return {
      resultId: d._id,
      date: d.createdAt,
      available: analytics?.available ?? false,
      totalInputEvents: a.totalInputEvents ?? null,
      insertionCount: a.insertionCount ?? null,
      deletionCount: a.deletionCount ?? null,
      replacementCount: a.replacementCount ?? null,
      activeTypingSeconds: a.activeTypingSeconds ?? null,
      idleSeconds: a.idleSeconds ?? null,
      totalPauseSeconds: a.totalPauseSeconds ?? null,
      pauseCount: a.pauseCount ?? null,
      backspaceCount: a.backspaceCount ?? null,
      correctionRate: a.correctionRate ?? null,
    };
  });

  // --------------------------------------------------
  // 9. Active attempt
  // --------------------------------------------------

  // Your actual document uses STARTED.
  // Guest attempts can be identified by guestAccessTokenHash.
  const started = await TypingAttempt.findOne({
    userId,
    status: "STARTED",
    isDemo: { $ne: true },
    guestAccessTokenHash: null,
  })
    .select({
      keyboardLayout: 1,
      startedAt: 1,
      examId: 1,
      categoryGroup: 1,
      passageId: 1,
      originalText: 1,
      typedText: 1,
      status: 1,
      isDemo: 1,
    })
    .sort({ createdAt: -1 })
    .lean();

  const activeAttempt = started
    ? {
        attemptId: started._id,
        examId: started.examId,
        categoryGroup: started.categoryGroup,
        passageId: started.passageId,
        keyboardLayout: started.keyboardLayout,
        startedAt: started.startedAt,
        status: started.status,
        typedChars: (started.typedText || "").length,
        passagePreview: (started.originalText || "").slice(0, 80),
      }
    : null;

  // --------------------------------------------------
  // 10. Response
  // --------------------------------------------------

  return res.json({
    kpis,
    activeAttempt,
    charts: {
      speedProgression,
      qualificationBreakdown,
      mistakeTypes,
      accuracyComparison,
      examComparison,
      activity,
    },
  });
};

/* ================================================================== *
 * 2. HISTORY
 * ================================================================== */

export const getHistory = async (req, res) => {
  const userId = oid(req.user._id);
  const { q, language, layout, status, examType } = req.query;

  // --------------------------------------------------
  // 1. Base filter
  // --------------------------------------------------

  const filter = {
    userId,
    isDemo: { $ne: true },
  };

  // --------------------------------------------------
  // 2. Language filter
  // --------------------------------------------------

  if (language && language !== "ALL") {
    filter.language = language;
  }

  // --------------------------------------------------
  // 3. Keyboard layout filter
  // --------------------------------------------------

  if (layout && layout !== "ALL") {
    filter["coreResult.keystrokes.keyboardLayout"] = layout;
  }

  // --------------------------------------------------
  // 4. Qualification filter
  // --------------------------------------------------

  if (status === "QUALIFIED") {
    filter.qualified = true;
  } else if (status === "NOT_QUALIFIED") {
    filter.qualified = false;
  }

  // --------------------------------------------------
  // 5. Exam type filter
  // --------------------------------------------------

  if (examType && examType !== "ALL") {
    filter.examType = examType;
  }

  // --------------------------------------------------
  // 6. Search filter
  // --------------------------------------------------

  if (q && String(q).trim()) {
    const rx = new RegExp(
      String(q)
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i",
    );

    filter.$or = [
      { "officialResult.exam": rx },
      { "officialResult.examCode": rx },
      { "officialResult.post": rx },
      { "officialResult.authority": rx },
    ];
  }

  // --------------------------------------------------
  // 7. Paginated result retrieval
  // --------------------------------------------------

  const { data: items, pagination } = await paginate(TypingResult, {
    filter,
    page: req.query.page,
    limit: req.query.limit,
    defaultLimit: 6,
    maxLimit: 50,
    sort: {
      createdAt: -1,
      _id: -1,
    },
  });

  // --------------------------------------------------
  // 8. Format history rows
  // --------------------------------------------------

  const rows = items.map((d) => {
    const m = d.coreResult?.mistakes || {};
    const w = d.coreResult?.word || {};
    const c = d.coreResult?.character || {};
    const k = d.coreResult?.keystrokes || {};
    const o = d.officialResult || {};

    const verificationStatus = d.metadata?.inputEvents?.status ?? "NOT_CHECKED";

    return {
      ...(d.toObject?.() ?? d),

      id: d._id,
      attemptId: d.attemptId,

      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
      elapsedSeconds: d.elapsedSeconds,

      isDemo: d.isDemo ?? false,
      expiresAt: d.expiresAt ?? null,

      // Verification information is displayed, not used as a filter.
      verified: isVerified(d),
      verificationStatus,
      verificationReason: d.metadata?.inputEvents?.reason ?? null,

      examId: d.examId,
      passageId: d.passageId,
      categoryGroup: d.categoryGroup,

      examType: d.examType,
      language: d.language,
      keyboardLayout: k.keyboardLayout,

      exam: o.exam,
      examCode: o.examCode,
      post: o.post,
      authority: o.authority,
      assessmentType: o.assessmentType,

      speed: o.speed,
      marks: o.marks,
      qualification: o.qualification,
      policyStatus: o.policyStatus,

      officialCalculationAvailable: d.officialCalculationAvailable,

      officialCalculationReason: d.officialCalculationReason,

      finalScore: d.finalScore,
      marksObtained: d.marksObtained,
      maxMarks: d.maxMarks,
      qualified: d.qualified,
      qualificationReason: d.qualificationReason,

      accuracy: m.accuracy,
      errorPercentage: m.errorPercentage,

      fullMistakes: m.fullMistakes,
      halfMistakes: m.halfMistakes,
      ignoredMistakes: m.ignoredMistakes,
      totalMistakes: m.totalMistakes,
      penalisedMistakes: m.penalisedMistakes,

      word: {
        expected: w.expectedWords,
        typed: w.typedWords,
        correct: w.correctWords,
        incorrect: w.incorrectWords,
        missing: w.missingWords,
        extra: w.extraWords,
        accuracy: w.accuracy,
        grossWpm: w.grossWpm,
        correctWpm: w.correctWpm,
      },

      character: {
        expected: c.expectedCharacters,
        typed: c.typedCharacters,
        correct: c.correctCharacters,
        incorrect: c.incorrectCharacters,
        missing: c.missingCharacters,
        extra: c.extraCharacters,
        accuracy: c.accuracy,
        correctCpm: c.correctCpm,
        grossCpm: c.grossCpm,
      },

      keystrokes: {
        version: k.version,
        unit: k.unit,
        keyboardLayout: k.keyboardLayout,
        keystrokesPerWord: k.keystrokesPerWord,
        expected: k.expectedKeystrokes,
        typed: k.typedKeystrokes,
        aligned: k.alignedKeystrokes,
        errors: k.errorKeystrokes,
        accuracy: k.keystrokeAccuracy,
        grossKdph: k.grossKdph,
        alignedKdph: k.alignedKdph,
        grossStandardWpm: k.grossStandardWpm,
        alignedStandardWpm: k.alignedStandardWpm,
      },

      mistakeDetails: {
        byType: m.byType || {},
        records: m.records || [],
        recordCount: m.recordCount ?? 0,
        recordsTruncated: m.recordsTruncated ?? false,
      },
    };
  });

  // --------------------------------------------------
  // 9. Response
  // --------------------------------------------------

  return res.json({
    ...pagination,
    items: rows,
  });
};

/* ================================================================== *
 * 3. RESULT DETAIL
 * ================================================================== */

export const getResultDetail = async (req, res) => {
  const userId = oid(req.user._id);

  // Validate result ID
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      message: "Invalid result id",
    });
  }

  const id = oid(req.params.id);

  // Fetch user's non-demo result
  const result = await TypingResult.findOne({
    _id: id,
    userId,
    isDemo: { $ne: true },
  }).lean();

  if (!result) {
    return res.status(404).json({
      message: "Result not found",
    });
  }

  // Determine sections using TypingResult.examType
  const examType = result.examType;

  const wantsWord = examType === "WORD" || examType === "HYBRID";
  const wantsCharacter = examType === "CHARACTER" || examType === "HYBRID";

  const sections = [
    ...(wantsWord ? ["word"] : []),
    ...(wantsCharacter ? ["character"] : []),
  ];

  const characterResultId = result.details?.characterResultId;

  // Fetch only the required documents
  const [word, analytics, charDoc, attempt] = await Promise.all([
    wantsWord
      ? WordResult.findOne({
          typingResultId: id,
        }).lean()
      : null,

    TypingAnalytics.findOne({
      typingResultId: id,
    }).lean(),

    wantsCharacter &&
    characterResultId &&
    mongoose.isValidObjectId(characterResultId)
      ? CharacterResult.findOne({
          _id: characterResultId,
          typingResultId: id,
        }).lean()
      : null,

    req.query.includeText === "true"
      ? TypingAttempt.findOne({
          _id: result.attemptId,
          userId,
          isDemo: { $ne: true },
        })
          .select({
            originalText: 1,
            typedText: 1,
          })
          .lean()
      : null,
  ]);

  const core = result.coreResult || {};
  const m = core.mistakes || {};
  const o = result.officialResult || {};

  const verified = isVerified(result);

  // --------------------------------------------------
  // Scorecard
  // --------------------------------------------------

  const scorecard = {
    id: result._id,
    attemptId: result.attemptId,
    createdAt: result.createdAt,
    elapsedSeconds: result.elapsedSeconds,
    isDemo: result.isDemo,
    expiresAt: result.expiresAt,
    verified,

    verificationIssue: verified
      ? null
      : {
          status: result.metadata?.inputEvents?.status,
          reason: result.metadata?.inputEvents?.reason,
        },

    examType,
    language: result.language,
    keyboardLayout: core.keystrokes?.keyboardLayout,

    exam: o.exam,
    examCode: o.examCode,
    authority: o.authority,
    post: o.post,
    policyStatus: o.policyStatus,
    preset: m.rules?.presets || [],
    qualification: o.qualification,
    speed: o.speed,
    marks: o.marks,
    verification: o.verification,
    formula: o.calculation,
  };

  // --------------------------------------------------
  // Core Metrics
  // --------------------------------------------------

  const metrics = {
    netSpeed: {
      value: m.netWpm,
      gross: m.grossWpm,
      required: o.speed?.required,
      unit: o.speed?.unit,
    },

    marks: o.marks,

    typedAccuracy: {
      value: m.accuracy,
      passageAccuracy: core.word?.accuracy,
      errorPercentage: m.errorPercentage,
    },

    mistakePenalty: {
      full: m.fullMistakes,
      half: m.halfMistakes,
      ignored: m.ignoredMistakes,
      total: m.totalMistakes,
      penalised: m.penalisedMistakes,

      byType: Object.fromEntries(
        Object.entries(m.byType || {}).map(([key, value]) => [
          key,
          typeCount(value),
        ]),
      ),
    },

    keystrokes: core.keystrokes,
  };

  // --------------------------------------------------
  // Word Section
  // --------------------------------------------------

  let wordSection = null;

  if (wantsWord && word) {
    const missing = normaliseMissing(word.errors?.missing);

    wordSection = {
      summary: core.word,

      completionPercentage: word.metrics?.completionPercentage,
      remainingPercentage: word.metrics?.remainingPercentage,

      quartiles: word.positionAnalytics?.sections || [],

      incorrect: (word.errors?.incorrect || []).slice(0, 50),
      extra: (word.errors?.extra || []).slice(0, 50),

      missing: {
        ...missing,
        tailPreview: word.untypedTailPreview || missing.tailPreview,
      },

      frequentErrors: (word.frequentErrors?.incorrect || []).slice(0, 10),

      mistakeRecords: m.records || [],
      mistakeRecordCount: m.recordCount,

      charSummary: word.charSummary || null,
    };
  }

  // --------------------------------------------------
  // Character Section
  // --------------------------------------------------

  let characterSection = null;

  if (wantsCharacter) {
    const characterMetrics = charDoc?.errorMetrics || {};

    characterSection = {
      summary: core.character || null,

      pie: {
        correct:
          characterMetrics.correctCharacters ??
          core.character?.correctCharacters ??
          0,

        incorrect:
          characterMetrics.incorrectCharacters ??
          core.character?.incorrectCharacters ??
          0,

        extra:
          characterMetrics.extraCharacters ??
          core.character?.extraCharacters ??
          0,

        missing:
          characterMetrics.missingCharacters ??
          core.character?.missingCharacters ??
          0,
      },

      detail: charDoc
        ? {
            errorMetrics: charDoc.errorMetrics || null,

            incorrect: (charDoc.errors?.incorrect || []).slice(0, 100),
            missing: (charDoc.errors?.missing || []).slice(0, 100),
            extra: (charDoc.errors?.extra || []).slice(0, 100),

            frequentErrors: charDoc.frequentErrors || null,

            sections: charDoc.positionAnalytics?.sections || [],

            metrics: charDoc.metrics || null,
          }
        : null,
    };
  }

  // --------------------------------------------------
  // Analytics
  // --------------------------------------------------

  const analyticsSection = analytics
    ? {
        available: analytics.available,
        intervalSeconds: analytics.intervalSeconds,
        totalDurationSeconds: analytics.totalDurationSeconds,

        speedTimeline: analytics.speedTimeline || [],

        activity: analytics.activityAnalytics,

        wordAnalytics: wantsWord ? analytics.wordAnalytics : null,

        characterAnalytics: wantsCharacter
          ? analytics.characterAnalytics
          : null,

        insights: analytics.insights,
      }
    : null;

  // --------------------------------------------------
  // Final Response
  // --------------------------------------------------

  return res.json({
    scorecard,
    metrics,
    sections,

    ...(wantsWord && {
      word: wordSection,
    }),

    ...(wantsCharacter && {
      character: characterSection,
    }),

    analytics: analyticsSection,

    text: attempt
      ? {
          original: attempt.originalText,
          typed: attempt.typedText,
        }
      : null,
  });
};

/* ================================================================== *
 * 4. RESULT SWITCHER
 * ================================================================== */

export const listResults = async (req, res) => {
  const userId = oid(req.user._id);

  const { data, pagination } = await paginate(TypingResult, {
    filter: {
      userId,
      isDemo: { $ne: true },
    },

    page: req.query.page,
    limit: req.query.limit,

    defaultLimit: 10,
    maxLimit: 50,

    sort: {
      createdAt: -1,
      _id: -1,
    },

    select: {
      createdAt: 1,
      elapsedSeconds: 1,
      examType: 1,
      language: 1,

      "officialResult.exam": 1,
      "officialResult.examCode": 1,
      "officialResult.authority": 1,
      "officialResult.post": 1,
      "officialResult.speed": 1,
      "officialResult.marks": 1,
      "officialResult.qualification": 1,

      "coreResult.word": 1,
      "coreResult.character": 1,
      "coreResult.mistakes.accuracy": 1,
      "coreResult.mistakes.netWpm": 1,
    },
  });

  return res.json({
    ...pagination,

    items: data.map((result) => ({
      id: result._id,

      createdAt: result.createdAt,
      elapsedSeconds: result.elapsedSeconds,

      examType: result.examType,
      language: result.language,

      exam: result.officialResult?.exam,
      examCode: result.officialResult?.examCode,
      authority: result.officialResult?.authority,
      post: result.officialResult?.post,

      netSpeed:
        result.officialResult?.speed?.value ??
        result.coreResult?.mistakes?.netWpm,

      speed: result.officialResult?.speed || null,

      marks: result.officialResult?.marks || null,

      qualification: result.officialResult?.qualification || null,

      accuracy: result.coreResult?.mistakes?.accuracy ?? null,

      wordSummary: result.coreResult?.word || null,

      characterSummary: result.coreResult?.character || null,
    })),
  });
};
