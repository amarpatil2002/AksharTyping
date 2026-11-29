import mongoose from "mongoose";
import TypingAttempt from "../modules/akshar-ai-typing-module/models/TypingAttempt.js";

function isLegacyUniqueUserExamIndex(index) {
  const keys = Object.keys(index.key ?? {});
  return (
    index.unique === true &&
    keys.length === 2 &&
    index.key.userId === 1 &&
    index.key.examId === 1
  );
}

async function ensureTypingAttemptIndexes() {
  const indexes = await TypingAttempt.collection.indexes().catch((error) => {
    if (error.code === 26 || error.codeName === "NamespaceNotFound") return [];
    throw error;
  });

  for (const index of indexes.filter(isLegacyUniqueUserExamIndex)) {
    await TypingAttempt.collection.dropIndex(index.name);
    console.warn(
      `Removed obsolete unique index ${index.name}; users may have multiple attempts for an exam.`,
    );
  }

  await TypingAttempt.createIndexes();
}

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing from .env.");
  await mongoose.connect(uri);
  await ensureTypingAttemptIndexes();
  console.log("Connected to MongoDB.");
}
