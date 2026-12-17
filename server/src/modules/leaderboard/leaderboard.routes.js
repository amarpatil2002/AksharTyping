import { Router } from "express";
import rateLimit from "express-rate-limit";

import {
  getLeaderboard,
  getAuthenticatedLeaderboard,
  getMyLeaderboardRank,
} from "./leaderboard.controller.js";

import asyncHandler from "../../utils/asyncHandler.js";
import { verifyToken } from "../../middleware/verifyToken.js";

const router = Router();

const handle = asyncHandler;

const leaderboardLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

// 1. Public leaderboard
router.get("/rank", leaderboardLimiter, handle(getLeaderboard));

// 2. Authenticated leaderboard with highlighted user
router.get(
  "/auth-rank",
  verifyToken,
  leaderboardLimiter,
  handle(getAuthenticatedLeaderboard),
);

// 3. Authenticated user's actual rank only
router.get(
  "/my-rank",
  verifyToken,
  leaderboardLimiter,
  handle(getMyLeaderboardRank),
);

export default router;
