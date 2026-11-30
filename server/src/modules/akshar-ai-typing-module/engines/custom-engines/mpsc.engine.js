"use strict";

import { TYPING_EXAM_IDS } from "../../config/examIds.js";

const MPSC_EXAMS = Object.freeze({
  [TYPING_EXAM_IDS.MPSC_GROUP_C_CLERK_TYPIST_ENGLISH]: {
    authority: "MPSC",
    exam: "MPSC Group C",
    post: "Clerk-Typist",

    language: "english",
    examType: "WORD",
    status: "PARTIALLY_VERIFIED",

    durationSeconds: 600,

    target: {
      unit: "WPM",
      minimum: 40,
    },

    counting: {
      wordMethod: "SPACE_SEPARATED",
      caseSensitive: false,
      punctuationSensitive: true,
    },

    qualification: {
      type: "MINIMUM_SPEED",
      minimumWpm: 40,
    },

    marks: {
      enabled: false,
    },

    formula: {
      officialEnabled: false,
      qualification: "correctWpm >= minimumWpm",
    },

    officialSource: {
      url: "https://mpsc.gov.in/",
    },
  },

  [TYPING_EXAM_IDS.MPSC_GROUP_C_CLERK_TYPIST_MARATHI]: {
    authority: "MPSC",
    exam: "MPSC Group C",
    post: "Clerk-Typist",

    language: "marathi",
    examType: "WORD",
    status: "PARTIALLY_VERIFIED",

    durationSeconds: 600,

    target: {
      unit: "WPM",
      minimum: 30,
    },

    counting: {
      wordMethod: "SPACE_SEPARATED",
      caseSensitive: false,
      punctuationSensitive: true,
    },

    qualification: {
      type: "MINIMUM_SPEED",
      minimumWpm: 30,
    },

    marks: {
      enabled: false,
    },

    formula: {
      officialEnabled: false,
      qualification: "correctWpm >= minimumWpm",
    },

    officialSource: {
      url: "https://mpsc.gov.in/",
    },
  },
});

function getMpscPolicy(engineId) {
  const policy = MPSC_EXAMS[engineId];

  if (!policy) {
    throw new Error(`MPSC policy not found: ${engineId}`);
  }

  return policy;
}

function calculateMpscResult({ engineId, coreResult }) {
  if (!coreResult) {
    throw new Error("coreResult is required");
  }

  const policy = getMpscPolicy(engineId);

  const correctWpm = Number(coreResult.correctWpm) || 0;
  const minimumWpm = Number(policy.qualification.minimumWpm) || 0;

  const passed = correctWpm >= minimumWpm;

  return {
    marks: null,
    maximumMarks: null,
    percentage: null,
    passed,
    status: passed ? "PASS" : "FAIL",
  };
}

function hasMpscExam(id) {
  return Boolean(MPSC_EXAMS[id]);
}

export { MPSC_EXAMS, getMpscPolicy, calculateMpscResult, hasMpscExam };
