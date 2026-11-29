"use strict";

/**
 * Akshar AI - Core Hybrid Result Engine
 *
 * Responsible only for calculating both:
 *   - WORD result
 *   - CHARACTER result
 *
 * NOT responsible for:
 *   - Exam-specific marks
 *   - Pass/fail
 *   - Exam qualification
 *   - Official hybrid formulas
 *   - Negative marking
 */

import {
  calculateWordResult,
  validateWordResult,
} from "./wordResult.engine.js";

import {
  calculateCharacterResult,
  validateCharacterResult,
} from "./characterResult.engine.js";

/**
 * Calculate generic HYBRID result.
 *
 * The result contains both word-level and
 * character-level metrics.
 *
 * No exam-specific weighting or marks are applied here.
 */
function calculateHybridResult({
  expectedText,
  typedText,
  elapsedSeconds,
  wordOptions = {},
  characterOptions = {},
}) {
  if (typeof expectedText !== "string") {
    throw new TypeError("expectedText must be a string");
  }

  if (typeof typedText !== "string") {
    throw new TypeError("typedText must be a string");
  }

  const word = calculateWordResult({
    expectedText,
    typedText,
    elapsedSeconds,
    options: wordOptions,
  });

  const character = calculateCharacterResult({
    expectedText,
    typedText,
    elapsedSeconds,
    options: characterOptions,
  });

  return {
    word,
    character,
    elapsedSeconds:
      Number.isFinite(elapsedSeconds) && elapsedSeconds > 0
        ? elapsedSeconds
        : 0,
  };
}

/**
 * Validate HYBRID result integrity.
 */
function validateHybridResult(result) {
  if (!result || typeof result !== "object") {
    return false;
  }

  if (!validateWordResult(result.word)) {
    return false;
  }

  if (!validateCharacterResult(result.character)) {
    return false;
  }

  if (!Number.isFinite(result.elapsedSeconds) || result.elapsedSeconds < 0) {
    return false;
  }

  if (result.word.elapsedSeconds !== result.elapsedSeconds) {
    return false;
  }

  if (result.character.elapsedSeconds !== result.elapsedSeconds) {
    return false;
  }

  return true;
}

export {
  calculateHybridResult,
  validateHybridResult,
};
