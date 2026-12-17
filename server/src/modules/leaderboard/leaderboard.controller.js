import TypingResult from "../../modules/typing-exam/models/TypingResult.js";
import { getPagination, getPaginationMeta } from "../../utils/pagination.js";

const LEADERBOARD_METRICS = {
  word: {
    scoreField: "coreResult.word.correctWpm",
    accuracyField: "coreResult.word.accuracy",
    unit: "WPM",
  },
  character: {
    scoreField: "coreResult.character.correctCpm",
    accuracyField: "coreResult.character.accuracy",
    unit: "CPM",
  },
  keystrokes: {
    scoreField: "coreResult.keystrokes.alignedKdph",
    accuracyField: "coreResult.keystrokes.keystrokeAccuracy",
    unit: "KDPH",
  },
};

const VALID_PERIODS = ["all-time", "weekly", "monthly"];

const USER_COLLECTION = "users";
const EXAM_COLLECTION = "typingexams";

/**
 * Validate query parameters.
 */
const getLeaderboardConfig = (req, res) => {
  const metric = String(req.query.metric || "word")
    .trim()
    .toLowerCase();

  const period = String(req.query.period || "all-time")
    .trim()
    .toLowerCase();

  const config = LEADERBOARD_METRICS[metric];

  if (!config) {
    res.status(400).json({
      success: false,
      message: "Invalid leaderboard metric",
    });
    return null;
  }

  if (!VALID_PERIODS.includes(period)) {
    res.status(400).json({
      success: false,
      message: "Invalid leaderboard period",
    });
    return null;
  }

  const keyboardLayout = req.query.keyboardLayout
    ? String(req.query.keyboardLayout).trim().toUpperCase()
    : null;

  return {
    metric,
    period,
    config,
    keyboardLayout,
  };
};

/**
 * Common filters for all leaderboard APIs.
 */
const buildLeaderboardMatch = ({ config, period, keyboardLayout }) => {
  const now = new Date();
  let startDate = null;

  if (period === "weekly") {
    startDate = new Date(now);
    startDate.setUTCHours(0, 0, 0, 0);

    const daysSinceMonday = (startDate.getUTCDay() + 6) % 7;

    startDate.setUTCDate(startDate.getUTCDate() - daysSinceMonday);
  }

  if (period === "monthly") {
    startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  }

  const match = {
    userId: {
      $exists: true,
      $ne: null,
    },

    isDemo: { $ne: true },
    isGuest: { $ne: true },

    "metadata.inputEvents.status": {
      $ne: "REJECTED",
    },

    [config.scoreField]: {
      $gt: 0,
      $type: "number",
    },

    [config.accuracyField]: {
      $gte: 0,
      $lte: 100,
      $type: "number",
    },

    createdAt: {
      $lte: now,
    },
  };

  if (startDate) {
    match.createdAt.$gte = startDate;
  }

  if (keyboardLayout) {
    match["coreResult.keystrokes.keyboardLayout"] = keyboardLayout;
  }

  return match;
};

/**
 * Shared ranking pipeline.
 *
 * Ranking priority:
 * 1. Higher speed
 * 2. Higher accuracy
 * 3. Fewer penalised mistakes
 * 4. Earlier completion
 * 5. Lower result ID
 *
 * Each user gets only their best attempt.
 */
const buildRankingStages = (config, match) => [
  {
    $match: match,
  },

  {
    $set: {
      _penalisedMistakes: {
        $ifNull: ["$coreResult.mistakes.penalisedMistakes", 0],
      },
    },
  },

  // Single composite sorting field.
  {
    $set: {
      _rankOrder: {
        score: {
          $multiply: [-1, `$${config.scoreField}`],
        },
        accuracy: {
          $multiply: [-1, `$${config.accuracyField}`],
        },
        mistakes: "$_penalisedMistakes",
        createdAt: "$createdAt",
        resultId: "$_id",
      },
    },
  },

  // Select the best result of each user.
  {
    $sort: {
      _rankOrder: 1,
    },
  },

  {
    $group: {
      _id: "$userId",
      result: {
        $first: "$$ROOT",
      },
    },
  },

  {
    $replaceRoot: {
      newRoot: "$result",
    },
  },

  // Calculate actual global rank.
  {
    $setWindowFields: {
      sortBy: {
        _rankOrder: 1,
      },
      output: {
        rank: {
          $documentNumber: {},
        },
      },
    },
  },

  {
    $sort: {
      _rankOrder: 1,
    },
  },
];

/**
 * Fetch public candidate and exam details.
 */
const buildDetailsStages = () => [
  {
    $lookup: {
      from: USER_COLLECTION,
      localField: "userId",
      foreignField: "_id",
      pipeline: [
        {
          $project: {
            _id: 0,
            name: 1,
            avatarUrl: 1,
          },
        },
      ],
      as: "candidate",
    },
  },

  {
    $unwind: {
      path: "$candidate",
      preserveNullAndEmptyArrays: true,
    },
  },

  {
    $lookup: {
      from: EXAM_COLLECTION,
      localField: "examId",
      foreignField: "_id",
      pipeline: [
        {
          $project: {
            _id: 0,
            name: 1,
            code: 1,
            authority: 1,
            post: 1,
            state: 1,
            examType: 1,
            scope: 1,
          },
        },
      ],
      as: "exam",
    },
  },

  {
    $unwind: {
      path: "$exam",
      preserveNullAndEmptyArrays: true,
    },
  },
];

/**
 * Common response projection.
 */
const buildLeaderboardProjection = (config) => ({
  _id: 0,

  userId: 1,
  rank: 1,

  candidate: {
    name: {
      $ifNull: ["$candidate.name", "Unknown candidate"],
    },
    avatar: {
      $ifNull: ["$candidate.avatarUrl", null],
    },
  },

  exam: {
    name: "$exam.name",
    code: "$exam.code",
    authority: "$exam.authority",
    post: "$exam.post",
    state: "$exam.state",
    examType: "$exam.examType",
    scope: "$exam.scope",
  },

  language: 1,

  keyboardLayout: "$coreResult.keystrokes.keyboardLayout",

  score: `$${config.scoreField}`,
  accuracy: `$${config.accuracyField}`,

  speed: {
    wpm: "$coreResult.word.correctWpm",
    cpm: "$coreResult.character.correctCpm",
    kdph: "$coreResult.keystrokes.alignedKdph",
  },

  mistakes: {
    full: "$coreResult.mistakes.fullMistakes",
    half: "$coreResult.mistakes.halfMistakes",
    ignored: "$coreResult.mistakes.ignoredMistakes",
    total: "$coreResult.mistakes.totalMistakes",
    penalised: "$_penalisedMistakes",
  },

  achievedAt: "$createdAt",
});

/**
 * Format response.
 *
 * userId is used internally for highlighting,
 * but is not exposed in the response.
 */
const formatLeaderboardItem = (item, unit, currentUserId = null) => {
  const { userId, ...publicItem } = item;

  return {
    ...publicItem,
    unit,

    ...(currentUserId
      ? {
          isMe: String(userId) === String(currentUserId),
        }
      : {}),
  };
};

/**
 * Build common pipeline before pagination.
 */
const buildBasePipeline = (config, match) => [
  ...buildRankingStages(config, match),
  ...buildDetailsStages(),
  {
    $project: buildLeaderboardProjection(config),
  },
];

/**
 * PUBLIC GLOBAL LEADERBOARD
 *
 * GET /api/v1/leaderboard/rank
 *
 * No authentication required.
 */
export const getLeaderboard = async (req, res, next) => {
  try {
    const options = getLeaderboardConfig(req, res);

    if (!options) return;

    const { metric, period, config, keyboardLayout } = options;

    const {
      page: currentPage,
      limit: pageSize,
      skip,
    } = getPagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });

    const match = buildLeaderboardMatch({
      config,
      period,
      keyboardLayout,
    });

    const pipeline = [
      ...buildBasePipeline(config, match),

      {
        $facet: {
          leaderboard: [
            {
              $skip: skip,
            },
            {
              $limit: pageSize,
            },
          ],

          totalCount: [
            {
              $count: "total",
            },
          ],
        },
      },
    ];

    const [result] = await TypingResult.aggregate(pipeline).allowDiskUse(true);

    const leaderboard = result?.leaderboard || [];
    const total = result?.totalCount?.[0]?.total || 0;

    return res.status(200).json({
      success: true,
      message: "Global leaderboard fetched successfully",

      data: {
        metric,
        period,
        unit: config.unit,
        keyboardLayout: keyboardLayout || "all",

        pagination: getPaginationMeta(currentPage, pageSize, total),

        leaderboard: leaderboard.map((item) =>
          formatLeaderboardItem(item, config.unit),
        ),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * AUTHENTICATED GLOBAL LEADERBOARD
 *
 * GET /api/v1/leaderboard/me
 *
 * Returns:
 * - Logged-in user's actual rank separately.
 * - Normal paginated leaderboard.
 * - isMe: true for the logged-in user's row.
 */
export const getAuthenticatedLeaderboard = async (req, res, next) => {
  try {
    const options = getLeaderboardConfig(req, res);

    if (!options) return;

    const { metric, period, config, keyboardLayout } = options;

    const {
      page: currentPage,
      limit: pageSize,
      skip,
    } = getPagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });

    const match = buildLeaderboardMatch({
      config,
      period,
      keyboardLayout,
    });

    const pipeline = [
      ...buildBasePipeline(config, match),

      {
        $facet: {
          leaderboard: [
            {
              $skip: skip,
            },
            {
              $limit: pageSize,
            },
          ],

          myRank: [
            {
              $match: {
                userId: req.user._id,
              },
            },
            {
              $limit: 1,
            },
          ],

          totalCount: [
            {
              $count: "total",
            },
          ],
        },
      },
    ];

    const [result] = await TypingResult.aggregate(pipeline).allowDiskUse(true);

    const currentUserId = req.user._id;

    const leaderboard = result?.leaderboard || [];
    const myRank = result?.myRank?.[0] || null;
    const total = result?.totalCount?.[0]?.total || 0;

    return res.status(200).json({
      success: true,
      message: "Authenticated leaderboard fetched successfully",

      data: {
        metric,
        period,
        unit: config.unit,
        keyboardLayout: keyboardLayout || "all",

        myRank: myRank
          ? formatLeaderboardItem(myRank, config.unit, currentUserId)
          : null,

        pagination: getPaginationMeta(currentPage, pageSize, total),

        leaderboard: leaderboard.map((item) =>
          formatLeaderboardItem(item, config.unit, currentUserId),
        ),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * AUTHENTICATED USER'S ACTUAL GLOBAL RANK
 *
 * GET /api/v1/leaderboard/my-rank
 *
 * Returns only the logged-in user's best result and rank.
 */
export const getMyLeaderboardRank = async (req, res, next) => {
  try {
    const options = getLeaderboardConfig(req, res);

    if (!options) return;

    const { metric, period, config, keyboardLayout } = options;

    const match = buildLeaderboardMatch({
      config,
      period,
      keyboardLayout,
    });

    const pipeline = [
      ...buildBasePipeline(config, match),

      {
        $match: {
          userId: req.user._id,
        },
      },

      {
        $limit: 1,
      },
    ];

    const [myRank] = await TypingResult.aggregate(pipeline).allowDiskUse(true);

    if (!myRank) {
      return res.status(200).json({
        success: true,
        message: "No eligible leaderboard result found",
        data: null,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Your leaderboard rank fetched successfully",

      data: {
        ...formatLeaderboardItem(myRank, config.unit, req.user._id),
        metric,
        period,
        keyboardLayout: keyboardLayout || "all",
      },
    });
  } catch (error) {
    next(error);
  }
};
