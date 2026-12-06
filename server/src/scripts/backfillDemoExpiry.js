import "dotenv/config";

import mongoose from "mongoose";
import { connectDatabase } from "../config/database.js";
import TypingAttempt from "../modules/akshar-ai-typing-module/models/TypingAttempt.js";
import TypingExam from "../modules/akshar-ai-typing-module/models/TypingExam.js";
import TypingResult from "../modules/akshar-ai-typing-module/models/TypingResult.js";

function positiveMinutes(name, fallback) {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

async function backfillDemoExpiries() {
  const retentionMs = positiveMinutes("DEMO_RESULT_RETENTION_MINUTES", 30) * 60_000;
  const recoveryMs = positiveMinutes("DEMO_ATTEMPT_RECOVERY_MINUTES", 10) * 60_000;
  const examDurations = new Map();
  let updatedAttempts = 0;
  let updatedResults = 0;
  const cursor = TypingAttempt.find({ isDemo: true, expiresAt: null })
    .select("examId status startedAt submittedAt createdAt updatedAt")
    .lean()
    .cursor();

  for await (const attempt of cursor) {
    let expiresAt;
    if (attempt.status === "SUBMITTED") {
      const submittedAt = attempt.submittedAt ?? attempt.updatedAt ?? attempt.createdAt;
      expiresAt = new Date(new Date(submittedAt).getTime() + retentionMs);
    } else {
      let durationSeconds = examDurations.get(String(attempt.examId));
      if (durationSeconds === undefined) {
        const exam = await TypingExam.findById(attempt.examId)
          .select("durationSeconds")
          .lean();
        durationSeconds = Number(exam?.durationSeconds) || 0;
        examDurations.set(String(attempt.examId), durationSeconds);
      }
      const startedAt = attempt.startedAt ?? attempt.createdAt;
      expiresAt = new Date(
        new Date(startedAt).getTime() + durationSeconds * 1000 + recoveryMs,
      );
    }

    const update = await TypingAttempt.updateOne(
      { _id: attempt._id, isDemo: true, expiresAt: null },
      { $set: { expiresAt } },
    );
    if (update.modifiedCount) updatedAttempts += 1;

    if (attempt.status === "SUBMITTED") {
      const resultUpdate = await TypingResult.updateMany(
        { attemptId: attempt._id, isDemo: true, expiresAt: null },
        { $set: { userId: null, expiresAt } },
      );
      updatedResults += resultUpdate.modifiedCount ?? 0;
    }
  }

  return { updatedAttempts, updatedResults };
}

try {
  await connectDatabase();
  const result = await backfillDemoExpiries();
  console.info("[Demo Expiry Backfill]", result);
} catch (error) {
  console.error("[Demo Expiry Backfill Error]", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
