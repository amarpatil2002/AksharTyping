"use strict";

import { TYPING_EXAM_IDS } from "../../config/examIds.js";

const RSSB_LDC_ENGINE_VERSION = "1.0.0";

const RSSB_LDC_EXAMS = Object.freeze({
  [TYPING_EXAM_IDS.RSSB_LDC_JUNIOR_ASSISTANT_HINDI]: {
    authority: "RSSB",
    exam: "Clerk Grade-II / Junior Assistant",
    post: "LDC / Junior Assistant",

    language: "hindi",
    examType: "WORD",

    status: "VERIFIED",

    phase: "PHASE_II",
    section: "HINDI_SPEED",

    durationSeconds: 600,

    marks: {
      maximum: 25,
      minimum: 9,
      marksPerCorrectWord: 0.0625,
    },

    formula: {
      version: "1.0.0",
      officialEnabled: true,
      marks: "min(correctWords * 0.0625, 25)",
    },

    officialSource: {
      url: "https://rssb.rajasthan.gov.in/",
    },
  },

  [TYPING_EXAM_IDS.RSSB_LDC_JUNIOR_ASSISTANT_ENGLISH]: {
    authority: "RSSB",
    exam: "Clerk Grade-II / Junior Assistant",
    post: "LDC / Junior Assistant",

    language: "english",
    examType: "WORD",

    status: "VERIFIED",

    phase: "PHASE_II",
    section: "ENGLISH_SPEED",

    durationSeconds: 600,

    marks: {
      maximum: 25,
      minimum: 9,
      marksPerCorrectWord: 0.05,
    },

    formula: {
      version: "1.0.0",
      officialEnabled: true,
      marks: "min(correctWords * 0.05, 25)",
    },

    officialSource: {
      url: "https://rssb.rajasthan.gov.in/",
    },
  },
});

function getRssbLdcPolicy(engineId) {
  const exam = RSSB_LDC_EXAMS[engineId];

  if (!exam) {
    throw new Error(`RSSB LDC exam not found: ${engineId}`);
  }

  return exam;
}

function calculateRssbLdcResult({ engineId, coreResult, elapsedSeconds }) {
  if (!coreResult) {
    throw new Error("coreResult is required");
  }

  const exam = getRssbLdcPolicy(engineId);

  const correctWords = Math.max(0, Number(coreResult.correctWords) || 0);

  const maximumMarks = exam.marks.maximum;
  const minimumMarks = exam.marks.minimum;
  const marksPerCorrectWord = exam.marks.marksPerCorrectWord;

  const marks = Math.min(
    maximumMarks,
    Number((correctWords * marksPerCorrectWord).toFixed(4)),
  );

  const percentage = Number(((marks / maximumMarks) * 100).toFixed(4));

  const passed = marks >= minimumMarks;

  return {
    marks,
    maximumMarks,
    percentage,

    correctWords,
    minimumMarks,

    passed,
    status: passed ? "PASS" : "FAIL",

    elapsedSeconds: Number(elapsedSeconds) || 0,

    officialCalculationAvailable: exam.formula.officialEnabled,

    officialCalculationReason: exam.formula.officialEnabled
      ? null
      : "Official calculation is not enabled.",
  };
}

function hasRssbLdcExam(engineId) {
  return Boolean(RSSB_LDC_EXAMS[engineId]);
}

export {
  RSSB_LDC_ENGINE_VERSION,
  RSSB_LDC_EXAMS,
  getRssbLdcPolicy,
  calculateRssbLdcResult,
  hasRssbLdcExam,
};
