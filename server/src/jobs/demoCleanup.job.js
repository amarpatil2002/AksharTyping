import cron from "node-cron";

import TypingAttempt from "../modules/akshar-ai-typing-module/models/TypingAttempt.js";
import TypingResult from "../modules/akshar-ai-typing-module/models/TypingResult.js";

const DEFAULT_BATCH_SIZE = 500;

export async function cleanupExpiredDemoAttempts({
  now = new Date(),
  batchSize = DEFAULT_BATCH_SIZE,
} = {}) {
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 5000) {
    throw new TypeError("batchSize must be an integer between 1 and 5000");
  }

  const totals = { deletedAttempts: 0, deletedResults: 0 };

  while (true) {
    const expiredAttempts = await TypingAttempt.find({
      isDemo: true,
      expiresAt: { $lte: now },
    })
      .select("_id")
      .sort({ expiresAt: 1, _id: 1 })
      .limit(batchSize)
      .lean();

    const attemptIds = expiredAttempts.map(({ _id }) => _id);
    if (!attemptIds.length) break;

    // Results are removed first; if this fails, attempts remain for retry.
    const results = await TypingResult.deleteMany({
      attemptId: { $in: attemptIds },
      isDemo: true,
      expiresAt: { $lte: now },
    });

    const attempts = await TypingAttempt.deleteMany({
      _id: { $in: attemptIds },
      isDemo: true,
      expiresAt: { $lte: now },
    });

    totals.deletedResults += results.deletedCount ?? 0;
    totals.deletedAttempts += attempts.deletedCount ?? 0;
  }

  return totals;
}

export function startDemoCleanupJob() {
  cron.schedule("*/15 * * * *", async () => {
    try {
      const result = await cleanupExpiredDemoAttempts();
      console.info("[Demo Cleanup]", result);
    } catch (error) {
      console.error("[Demo Cleanup Error]", error);
    }
  });
}
