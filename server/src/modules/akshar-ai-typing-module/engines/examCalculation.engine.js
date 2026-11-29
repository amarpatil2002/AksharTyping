"use strict";

import * as bhc from "./custom-engines/bhc.engine.js";
import * as mpsc from "./custom-engines/mpsc.engine.js";
import * as rssbLdc from "./custom-engines/rssbLdc.engine.js";

import { TYPING_LANGUAGES } from "../../../constant/typing.constants.js";

import { calculateWordResult } from "./wordResult.engine.js";
import { calculateCharacterResult } from "./characterResult.engine.js";
import { calculateHybridResult } from "./hybridResult.engine.js";

const FAMILIES = Object.freeze([bhc, mpsc, rssbLdc]);

/**
 * Calculate generic/core typing result.
 *
 * Core engine is responsible only for:
 * - words
 * - characters
 * - accuracy
 * - WPM / CPM
 * - correct / incorrect / missing / extra
 *
 * It does NOT calculate exam-specific marks or pass/fail.
 */
function calculateCoreResultByType({
  examType,
  language,
  expectedText,
  typedText,
  elapsedSeconds,
  options = {},
}) {
  const normalizedLanguage =
    typeof language === "string" ? language.trim().toLowerCase() : undefined;

  const languageConfig = normalizedLanguage
    ? TYPING_LANGUAGES[normalizedLanguage]
    : undefined;

  if (
    normalizedLanguage &&
    !languageConfig &&
    normalizedLanguage !== "bilingual"
  ) {
    throw new TypeError(`Unsupported typing language: ${language}`);
  }

  const coreOptions = {
    ...options,

    ...(languageConfig && options.locale === undefined
      ? {
          locale: languageConfig.code,
        }
      : {}),
  };

  const input = {
    expectedText,
    typedText,
    elapsedSeconds,
  };

  switch (examType) {
    case "WORD":
      return calculateWordResult({
        ...input,
        options: coreOptions,
      });

    case "CHARACTER":
      return calculateCharacterResult({
        ...input,
        options: coreOptions,
      });

    case "HYBRID":
      return calculateHybridResult({
        ...input,
        wordOptions: coreOptions,
        characterOptions: coreOptions,
      });

    default:
      throw new TypeError(`Unsupported exam type: ${examType}`);
  }
}

/**
 * Check whether an exam engine exists.
 */
function hasExamEngine(engineId) {
  return FAMILIES.some(
    (family) =>
      family.hasBhcExam?.(engineId) ||
      family.hasMpscExam?.(engineId) ||
      family.hasRssbLdcExam?.(engineId),
  );
}

/**
 * Get the configuration belonging to an engine.
 *
 * This is NOT a separate policy ID.
 * The engineId itself identifies the exam configuration.
 */
function getPolicy(engineId) {
  if (bhc.hasBhcExam?.(engineId)) {
    return bhc.getBhcPolicy(engineId);
  }

  if (mpsc.hasMpscExam?.(engineId)) {
    return mpsc.getMpscPolicy(engineId);
  }

  if (rssbLdc.hasRssbLdcExam?.(engineId)) {
    return rssbLdc.getRssbLdcPolicy(engineId);
  }

  throw new Error(`Unknown exam engineId: ${engineId}`);
}

/**
 * Calculate exam-specific result.
 *
 * engineId is the ONLY exam identifier required.
 *
 * Flow:
 *
 * coreResult
 *     ↓
 * engineId
 *     ↓
 * exam-specific engine
 *     ↓
 * official/application result
 */
function calculateExamResult({ engineId, coreResult, elapsedSeconds }) {
  if (!engineId) {
    throw new Error("engineId is required");
  }

  if (!coreResult) {
    throw new Error("coreResult is required");
  }

  if (bhc.hasBhcExam?.(engineId)) {
    return bhc.calculateBhcResult({
      engineId,
      coreResult,
      elapsedSeconds,
    });
  }

  if (mpsc.hasMpscExam?.(engineId)) {
    return mpsc.calculateMpscResult({
      engineId,
      coreResult,
      elapsedSeconds,
    });
  }

  if (rssbLdc.hasRssbLdcExam?.(engineId)) {
    return rssbLdc.calculateRssbLdcResult({
      engineId,
      coreResult,
      elapsedSeconds,
    });
  }

  throw new Error(`Exam engine not registered: ${engineId}`);
}

const BHC_EXAMS = bhc.BHC_EXAMS;
const MPSC_EXAMS = mpsc.MPSC_EXAMS;
const RSSB_LDC_EXAMS = rssbLdc.RSSB_LDC_EXAMS;

export {
  calculateCoreResultByType,
  hasExamEngine,
  getPolicy,
  calculateExamResult,
  BHC_EXAMS,
  MPSC_EXAMS,
  RSSB_LDC_EXAMS,
};
