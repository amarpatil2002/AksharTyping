"use strict";

/**
 * Akshar AI - Core Hybrid Result Engine
 *
 * Responsible only for calculating both:
 *   - WORD result
 *   - CHARACTER result
 *
 * The hybrid core result does NOT decide:
 *   - Exam-specific marks
 *   - Pass/fail
 *   - Minimum speed
 *   - Qualification
 *   - Negative marking
 *   - Official scoring formula
 *
 * The exam-specific engine decides how the WORD and CHARACTER
 * metrics are used.
 *
 * Enhanced in v1.3.0:
 *   - Preserves WORD error details
 *   - Preserves CHARACTER error details
 *   - Supports optional performance timeline
 *   - Does not return individual correct words/characters
 */

import {
  calculateWordResult,
  validateWordResult,
} from "./wordResult.engine.js";

import {
  calculateCharacterResult,
  validateCharacterResult,
} from "./characterResult.engine.js";

const CORE_HYBRID_ENGINE_VERSION = "1.3.0";

/**
 * Safely normalize elapsed seconds.
 */
function normalizeElapsedSeconds(elapsedSeconds) {
  const value = Number(elapsedSeconds);

  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }

  return value;
}

/**
 * Validate performance timeline input.
 *
 * Timeline is optional so existing callers remain compatible.
 *
 * Expected format:
 * [
 *   {
 *     elapsedSeconds: 60,
 *     typedText: "..."
 *   },
 *   {
 *     elapsedSeconds: 120,
 *     typedText: "..."
 *   }
 * ]
 */
function validatePerformanceTimelineInput(performanceTimeline) {
  if (performanceTimeline === null || performanceTimeline === undefined) {
    return true;
  }

  if (!Array.isArray(performanceTimeline)) {
    return false;
  }

  let previousElapsedSeconds = 0;

  for (const point of performanceTimeline) {
    if (!point || typeof point !== "object") {
      return false;
    }

    if (typeof point.typedText !== "string") {
      return false;
    }

    const elapsedSeconds = point.elapsedSeconds;

    if (
      typeof elapsedSeconds !== "number" ||
      !Number.isFinite(elapsedSeconds) ||
      elapsedSeconds <= previousElapsedSeconds
    ) {
      return false;
    }

    previousElapsedSeconds = elapsedSeconds;
  }

  return true;
}

/**
 * Calculate generic HYBRID result.
 *
 * Existing callers can continue using:
 *
 * calculateHybridResult({
 *   expectedText,
 *   typedText,
 *   elapsedSeconds,
 *   wordOptions,
 *   characterOptions,
 * });
 *
 * Optional performance timeline:
 *
 * performanceTimeline: [
 *   {
 *     elapsedSeconds: 60,
 *     typedText: "..."
 *   },
 *   {
 *     elapsedSeconds: 120,
 *     typedText: "..."
 *   }
 * ]
 */
function calculateHybridResult({
  expectedText,
  typedText,
  elapsedSeconds,
  wordOptions = {},
  characterOptions = {},
  performanceTimeline = null,
  inputEvents = [],
}) {
  if (typeof expectedText !== "string") {
    throw new TypeError("expectedText must be a string");
  }

  if (typeof typedText !== "string") {
    throw new TypeError("typedText must be a string");
  }

  if (
    wordOptions === null ||
    typeof wordOptions !== "object" ||
    Array.isArray(wordOptions)
  ) {
    throw new TypeError("wordOptions must be an object");
  }

  if (
    characterOptions === null ||
    typeof characterOptions !== "object" ||
    Array.isArray(characterOptions)
  ) {
    throw new TypeError("characterOptions must be an object");
  }

  if (!Array.isArray(inputEvents)) {
    throw new TypeError("inputEvents must be an array");
  }

  if (!validatePerformanceTimelineInput(performanceTimeline)) {
    throw new TypeError(
      "performanceTimeline must be an array of valid timeline points",
    );
  }

  const validElapsedSeconds = normalizeElapsedSeconds(elapsedSeconds);

  /**
   * WORD core calculation.
   *
   * The WORD engine is responsible for:
   *   - word counts
   *   - word accuracy
   *   - WPM
   *   - incorrect word details
   *   - missing word details
   *   - extra word details
   *   - optional WORD performance timeline
   */
  const word = calculateWordResult({
    expectedText,
    typedText,
    elapsedSeconds: validElapsedSeconds,
    options: wordOptions,
    performanceTimeline,
    inputEvents,
  });

  /**
   * CHARACTER core calculation.
   *
   * The CHARACTER engine is responsible for:
   *   - character counts
   *   - character accuracy
   *   - CPM
   *   - incorrect character details
   *   - missing character details
   *   - extra character details
   *   - optional CHARACTER performance timeline
   */
  const character = calculateCharacterResult({
    expectedText,
    typedText,
    elapsedSeconds: validElapsedSeconds,
    options: characterOptions,
    performanceTimeline,
    inputEvents,
  });

  const result = {
    word,
    character,
    elapsedSeconds: validElapsedSeconds,
  };

  /**
   * Keep the existing validation flow.
   */
  if (!validateHybridResult(result)) {
    throw new Error("HYBRID core engine produced an invalid result");
  }

  return result;
}

/**
 * Validate generic HYBRID result.
 */
function validateHybridResult(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  /**
   * Validate WORD result.
   *
   * This also validates the enhanced WORD error arrays
   * and optional WORD performance timeline because
   * validateWordResult() is responsible for those fields.
   */
  if (!validateWordResult(result.word)) {
    return false;
  }

  /**
   * Validate CHARACTER result.
   *
   * This also validates the enhanced CHARACTER error arrays
   * and optional CHARACTER performance timeline because
   * validateCharacterResult() is responsible for those fields.
   */
  if (!validateCharacterResult(result.character)) {
    return false;
  }

  if (!Number.isFinite(result.elapsedSeconds) || result.elapsedSeconds < 0) {
    return false;
  }

  /**
   * Both underlying engines must use the same elapsed time.
   */
  if (result.word.elapsedSeconds !== result.elapsedSeconds) {
    return false;
  }

  const characterElapsedSeconds =
    result.character.timeMetrics?.elapsedSeconds ??
    result.character.elapsedSeconds;

  if (characterElapsedSeconds !== result.elapsedSeconds) {
    return false;
  }

  return true;
}

export {
  CORE_HYBRID_ENGINE_VERSION,
  calculateHybridResult,
  validateHybridResult,
};
