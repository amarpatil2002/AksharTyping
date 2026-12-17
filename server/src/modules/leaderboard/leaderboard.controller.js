import mongoose from "mongoose";
import TypingResult from "../../modules/typing-exam/models/TypingResult.js";
import { getPagination, getPaginationMeta } from "../../utils/pagination.js";

const USER_COLLECTION = "users";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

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

/* -------------------------------------------------------------------------- */
/*                              Configuration                                 */
/* -------------------------------------------------------------------------- */

const getLeaderboardConfig = (query = {}) => {
  const metric = String(query.metric || "word").toLowerCase();
  const period = String(query.period || "all-time").toLowerCase();

  const keyboardLayout = query.keyboardLayout
    ? String(query.keyboardLayout).toUpperCase()
    : null;

  if (!LEADERBOARD_METRICS[metric]) {
    const error = new Error(
      "Invalid metric. Use word, character, or keystrokes.",
    );
    error.statusCode = 400;
    throw error;
  }

  if (!VALID_PERIODS.includes(period)) {
    const error = new Error(
      "Invalid period. Use all-time, weekly, or monthly.",
    );
    error.statusCode = 400;
    throw error;
  }

  return {
    metric,
    period,
    keyboardLayout,
    ...LEADERBOARD_METRICS[metric],
  };
};

/* -------------------------------------------------------------------------- */
/*                                  Period                                    */
/* -------------------------------------------------------------------------- */

const getDateFilter = (period) => {
  const now = new Date();

  if (period === "weekly") {
    const date = new Date(now);
    date.setDate(date.getDate() - 7);
    return date;
  }

  if (period === "monthly") {
    const date = new Date(now);
    date.setMonth(date.getMonth() - 1);
    return date;
  }

  return null;
};

/* -------------------------------------------------------------------------- */
/*                              Match conditions                              */
/* -------------------------------------------------------------------------- */

const buildLeaderboardMatch = (config) => {
  const match = {
    userId: {
      $exists: true,
      $ne: null,
    },

    // Exclude only demo attempts.
    // Passed, failed, rejected and guest attempts are included.
    isDemo: {
      $ne: true,
    },

    createdAt: {
      $exists: true,
      $lte: new Date(),
    },
  };

  const startDate = getDateFilter(config.period);

  if (startDate) {
    match.createdAt.$gte = startDate;
  }

  if (config.keyboardLayout) {
    match["coreResult.keystrokes.keyboardLayout"] = config.keyboardLayout;
  }

  return match;
};

/* -------------------------------------------------------------------------- */
/*                         Safe numeric conversion                            */
/* -------------------------------------------------------------------------- */

const numericValue = (field) => ({
  $convert: {
    input: field,
    to: "double",
    onError: 0,
    onNull: 0,
  },
});

/* -------------------------------------------------------------------------- */
/*                         Ranking aggregation pipeline                       */
/* -------------------------------------------------------------------------- */

const buildRankingStages = (config, match) => {
  const scorePath = `$${config.scoreField}`;
  const accuracyPath = `$${config.accuracyField}`;

  return [
    {
      $match: match,
    },

    // Create one sortable field for chronological attempt ordering.
    // Date is followed by ObjectId to break timestamp ties.
    {
      $set: {
        _attemptOrder: {
          $concat: [
            {
              $dateToString: {
                date: "$createdAt",
                format: "%Y%m%d%H%M%S%L",
                timezone: "UTC",
              },
            },
            "_",
            {
              $toString: "$_id",
            },
          ],
        },
      },
    },

    // Number each user's attempts from newest to oldest.
    // IMPORTANT: sortBy has exactly one top-level field.
    {
      $setWindowFields: {
        partitionBy: "$userId",

        sortBy: {
          _attemptOrder: -1,
        },

        output: {
          attemptNumber: {
            $documentNumber: {},
          },
        },
      },
    },

    // Keep latest 10 attempts per user.
    // No result-status filtering is performed.
    {
      $match: {
        attemptNumber: {
          $lte: 10,
        },
      },
    },

    // Make latest attempt first before grouping.
    {
      $sort: {
        userId: 1,
        attemptNumber: 1,
      },
    },

    // Group latest 10 attempts by user.
    {
      $group: {
        _id: "$userId",

        latestTest: {
          $first: "$$ROOT",
        },

        attempts: {
          $push: {
            score: numericValue(scorePath),
            accuracy: numericValue(accuracyPath),

            wpm: numericValue("$coreResult.word.correctWpm"),

            cpm: numericValue("$coreResult.character.correctCpm"),

            kdph: numericValue("$coreResult.keystrokes.alignedKdph"),

            typedKeystrokes: numericValue(
              "$coreResult.keystrokes.typedKeystrokes",
            ),

            alignedKeystrokes: numericValue(
              "$coreResult.keystrokes.alignedKeystrokes",
            ),

            errorKeystrokes: numericValue(
              "$coreResult.keystrokes.errorKeystrokes",
            ),

            fullMistakes: numericValue("$coreResult.mistakes.fullMistakes"),

            halfMistakes: numericValue("$coreResult.mistakes.halfMistakes"),

            ignoredMistakes: numericValue(
              "$coreResult.mistakes.ignoredMistakes",
            ),

            totalMistakes: numericValue("$coreResult.mistakes.totalMistakes"),

            penalisedMistakes: numericValue(
              "$coreResult.mistakes.penalisedMistakes",
            ),
          },
        },
      },
    },

    // Calculate averages from all selected attempts.
    // Missing or invalid numeric values count as zero.
    {
      $set: {
        attemptCount: {
          $size: "$attempts",
        },

        averages: {
          score: {
            $avg: "$attempts.score",
          },

          accuracy: {
            $avg: "$attempts.accuracy",
          },

          wpm: {
            $avg: "$attempts.wpm",
          },

          cpm: {
            $avg: "$attempts.cpm",
          },

          kdph: {
            $avg: "$attempts.kdph",
          },

          typedKeystrokes: {
            $avg: "$attempts.typedKeystrokes",
          },

          alignedKeystrokes: {
            $avg: "$attempts.alignedKeystrokes",
          },

          errorKeystrokes: {
            $avg: "$attempts.errorKeystrokes",
          },

          fullMistakes: {
            $avg: "$attempts.fullMistakes",
          },

          halfMistakes: {
            $avg: "$attempts.halfMistakes",
          },

          ignoredMistakes: {
            $avg: "$attempts.ignoredMistakes",
          },

          totalMistakes: {
            $avg: "$attempts.totalMistakes",
          },

          penalisedMistakes: {
            $avg: "$attempts.penalisedMistakes",
          },
        },

        // Second newest attempt.
        previousTest: {
          $arrayElemAt: ["$attempts", 1],
        },
      },
    },

    // Compare latest attempt with previous attempt.
    {
      $set: {
        lastTestTrend: {
          scoreDelta: {
            $cond: [
              { $gt: ["$attemptCount", 1] },
              {
                $subtract: [
                  numericValue(`$latestTest.${config.scoreField}`),
                  "$previousTest.score",
                ],
              },
              null,
            ],
          },

          wpmDelta: {
            $cond: [
              { $gt: ["$attemptCount", 1] },
              {
                $subtract: [
                  numericValue("$latestTest.coreResult.word.correctWpm"),
                  "$previousTest.wpm",
                ],
              },
              null,
            ],
          },

          accuracyDelta: {
            $cond: [
              { $gt: ["$attemptCount", 1] },
              {
                $subtract: [
                  numericValue(`$latestTest.${config.accuracyField}`),
                  "$previousTest.accuracy",
                ],
              },
              null,
            ],
          },

          mistakesDelta: {
            $cond: [
              { $gt: ["$attemptCount", 1] },
              {
                $subtract: [
                  numericValue("$latestTest.coreResult.mistakes.totalMistakes"),
                  "$previousTest.totalMistakes",
                ],
              },
              null,
            ],
          },

          keystrokesDelta: {
            $cond: [
              { $gt: ["$attemptCount", 1] },
              {
                $subtract: [
                  numericValue(
                    "$latestTest.coreResult.keystrokes.typedKeystrokes",
                  ),
                  "$previousTest.typedKeystrokes",
                ],
              },
              null,
            ],
          },
        },
      },
    },

    // Composite ranking criteria stored in one top-level field.
    {
      $set: {
        _rankOrder: {
          score: {
            $multiply: [-1, "$averages.score"],
          },

          accuracy: {
            $multiply: [-1, "$averages.accuracy"],
          },

          mistakes: "$averages.penalisedMistakes",

          latestActivity: {
            $multiply: [
              -1,
              {
                $toLong: "$latestTest.createdAt",
              },
            ],
          },

          userId: "$_id",
        },
      },
    },

    // Global rank.
    // sortBy contains exactly ONE top-level field.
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
};

/* -------------------------------------------------------------------------- */
/*                              User lookup                                   */
/* -------------------------------------------------------------------------- */

const buildUserLookupStages = () => [
  {
    $lookup: {
      from: USER_COLLECTION,
      localField: "_id",
      foreignField: "_id",

      pipeline: [
        {
          $project: {
            name: 1,
            fullName: 1,
            username: 1,
            avatarUrl: 1,
            avatar: 1,
          },
        },
      ],

      as: "user",
    },
  },

  {
    $unwind: {
      path: "$user",
      preserveNullAndEmptyArrays: true,
    },
  },
];

/* -------------------------------------------------------------------------- */
/*                                Projection                                  */
/* -------------------------------------------------------------------------- */

const buildProjectionStages = (config) => [
  {
    $project: {
      _id: 0,

      userId: "$_id",

      rank: 1,

      candidate: {
        name: {
          $ifNull: [
            "$user.name",
            {
              $ifNull: [
                "$user.fullName",
                {
                  $ifNull: ["$user.username", "Unknown candidate"],
                },
              ],
            },
          ],
        },

        avatar: {
          $ifNull: ["$user.avatarUrl", "$user.avatar"],
        },
      },

      attemptCount: 1,

      score: {
        $round: ["$averages.score", 2],
      },

      accuracy: {
        $round: ["$averages.accuracy", 2],
      },

      speed: {
        wpm: {
          $round: ["$averages.wpm", 2],
        },

        cpm: {
          $round: ["$averages.cpm", 2],
        },

        kdph: {
          $round: ["$averages.kdph", 2],
        },
      },

      keystrokes: {
        typed: {
          $round: ["$averages.typedKeystrokes", 2],
        },

        aligned: {
          $round: ["$averages.alignedKeystrokes", 2],
        },

        errors: {
          $round: ["$averages.errorKeystrokes", 2],
        },
      },

      mistakes: {
        full: {
          $round: ["$averages.fullMistakes", 2],
        },

        half: {
          $round: ["$averages.halfMistakes", 2],
        },

        ignored: {
          $round: ["$averages.ignoredMistakes", 2],
        },

        total: {
          $round: ["$averages.totalMistakes", 2],
        },

        penalised: {
          $round: ["$averages.penalisedMistakes", 2],
        },
      },

      lastTestTrend: {
        scoreDelta: {
          $round: ["$lastTestTrend.scoreDelta", 2],
        },

        wpmDelta: {
          $round: ["$lastTestTrend.wpmDelta", 2],
        },

        accuracyDelta: {
          $round: ["$lastTestTrend.accuracyDelta", 2],
        },

        mistakesDelta: {
          $round: ["$lastTestTrend.mistakesDelta", 2],
        },

        keystrokesDelta: {
          $round: ["$lastTestTrend.keystrokesDelta", 2],
        },
      },

      achievedAt: "$latestTest.createdAt",

      unit: {
        $literal: config.unit,
      },
    },
  },
];

/* -------------------------------------------------------------------------- */
/*                             Pipeline builder                               */
/* -------------------------------------------------------------------------- */

const buildRankedPipeline = (config) => [
  ...buildRankingStages(config, buildLeaderboardMatch(config)),

  ...buildUserLookupStages(),

  ...buildProjectionStages(config),
];

/* -------------------------------------------------------------------------- */
/*                              Response formatter                            */
/* -------------------------------------------------------------------------- */

const formatLeaderboardRows = (rows, currentUserId = null) => {
  const currentId = currentUserId ? String(currentUserId) : null;

  return rows.map((row) => {
    const { userId, ...leaderboardRow } = row;

    return {
      ...leaderboardRow,

      isMe: currentId ? String(userId) === currentId : false,
    };
  });
};

/* -------------------------------------------------------------------------- */
/*                            Public leaderboard                              */
/* -------------------------------------------------------------------------- */

// GET /leaderboard/rank
export const getLeaderboard = async (req, res) => {
  const config = getLeaderboardConfig(req.query);

  const { page, limit, skip } = getPagination(req.query, {
    defaultLimit: DEFAULT_LIMIT,
    maxLimit: MAX_LIMIT,
  });

  const [result] = await TypingResult.aggregate([
    ...buildRankingStages(config, buildLeaderboardMatch(config)),

    {
      $facet: {
        data: [
          {
            $skip: skip,
          },

          {
            $limit: limit,
          },

          ...buildUserLookupStages(),
          ...buildProjectionStages(config),
        ],

        metadata: [
          {
            $count: "total",
          },
        ],
      },
    },
  ]);

  const rows = result?.data || [];
  const total = result?.metadata?.[0]?.total || 0;

  return res.status(200).json({
    success: true,

    data: {
      leaderboard: formatLeaderboardRows(rows),

      pagination: getPaginationMeta(page, limit, total),
    },
  });
};

/* -------------------------------------------------------------------------- */
/*                       Authenticated leaderboard                            */
/* -------------------------------------------------------------------------- */

// GET /leaderboard/me
export const getAuthenticatedLeaderboard = async (req, res) => {
  const userId = req.user?._id || req.user?.id;

  if (!userId || !mongoose.isValidObjectId(userId)) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  const config = getLeaderboardConfig(req.query);

  const { page, limit, skip } = getPagination(req.query, {
    defaultLimit: DEFAULT_LIMIT,
    maxLimit: MAX_LIMIT,
  });

  const objectId = new mongoose.Types.ObjectId(userId);

  const rankingStages = buildRankingStages(
    config,
    buildLeaderboardMatch(config),
  );

  const [result] = await TypingResult.aggregate([
    ...rankingStages,

    {
      $facet: {
        data: [
          {
            $skip: skip,
          },

          {
            $limit: limit,
          },

          ...buildUserLookupStages(),
          ...buildProjectionStages(config),
        ],

        metadata: [
          {
            $count: "total",
          },
        ],
      },
    },
  ]);

  // Find the user's actual global rank.
  // Do not move this match before ranking.
  const [myRank] = await TypingResult.aggregate([
    ...rankingStages,

    {
      $match: {
        _id: objectId,
      },
    },

    ...buildUserLookupStages(),
    ...buildProjectionStages(config),
  ]);

  const rows = result?.data || [];
  const total = result?.metadata?.[0]?.total || 0;

  return res.status(200).json({
    success: true,

    data: {
      leaderboard: formatLeaderboardRows(rows, objectId),

      myRank: myRank ? formatLeaderboardRows([myRank], objectId)[0] : null,

      pagination: getPaginationMeta(page, limit, total),
    },
  });
};

/* -------------------------------------------------------------------------- */
/*                              Current user rank                             */
/* -------------------------------------------------------------------------- */

// GET /leaderboard/my-rank
export const getMyLeaderboardRank = async (req, res) => {
  const userId = req.user?._id || req.user?.id;

  if (!userId || !mongoose.isValidObjectId(userId)) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  const config = getLeaderboardConfig(req.query);
  const objectId = new mongoose.Types.ObjectId(userId);

  const [myRank] = await TypingResult.aggregate([
    ...buildRankedPipeline(config),

    {
      $match: {
        userId: objectId,
      },
    },
  ]);

  return res.status(200).json({
    success: true,

    data: {
      myRank: myRank ? formatLeaderboardRows([myRank], objectId)[0] : null,
    },
  });
};
