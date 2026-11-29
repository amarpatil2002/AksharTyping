export const GROUP_CODES = [
  "SSC",
  "RAILWAY",
  "CENTRAL_GOVT",
  "STATE_GOVT",
  "HIGH_COURT",
];

export const EXAM_TYPES = ["WORD", "CHARACTER", "HYBRID"];
export const LANGUAGES = [
  "english",
  "hindi",
  "assamese",
  "bengali",
  "bodo",
  "dogri",
  "gujarati",
  "kannada",
  "kashmiri",
  "konkani",
  "maithili",
  "malayalam",
  "manipuri",
  "marathi",
  "nepali",
  "odia",
  "punjabi",
  "sanskrit",
  "santali",
  "sindhi",
  "tamil",
  "telugu",
  "urdu",
];

export const TYPING_LANGUAGES = Object.freeze({
  english: Object.freeze({ code: "en", script: "LATIN", direction: "ltr" }),
  hindi: Object.freeze({ code: "hi", script: "DEVANAGARI", direction: "ltr" }),
  marathi: Object.freeze({ code: "mr", script: "DEVANAGARI", direction: "ltr" }),
  bengali: Object.freeze({ code: "bn", script: "BENGALI", direction: "ltr" }),
  gujarati: Object.freeze({ code: "gu", script: "GUJARATI", direction: "ltr" }),
  punjabi: Object.freeze({ code: "pa", script: "GURMUKHI", direction: "ltr" }),
  tamil: Object.freeze({ code: "ta", script: "TAMIL", direction: "ltr" }),
  telugu: Object.freeze({ code: "te", script: "TELUGU", direction: "ltr" }),
  kannada: Object.freeze({ code: "kn", script: "KANNADA", direction: "ltr" }),
  malayalam: Object.freeze({ code: "ml", script: "MALAYALAM", direction: "ltr" }),
  odia: Object.freeze({ code: "or", script: "ODIA", direction: "ltr" }),
  assamese: Object.freeze({ code: "as", script: "BENGALI_ASSAMESE", direction: "ltr" }),
  urdu: Object.freeze({ code: "ur", script: "ARABIC", direction: "rtl" }),
});

export const POLICY_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"];
export const VERIFICATION_STATUSES = ["NOT_VERIFIED", "VERIFIED", "REJECTED"];
export const ATTEMPT_STATUSES = [
  "IN_PROGRESS",
  "SUBMITTED",
  "EVALUATING",
  "COMPLETED",
  "EVALUATION_FAILED",
];

export const DEFAULT_GROUP_POLICY = {
  policyCode: "GROUP_DEFAULT",
  version: 1,
  status: "DRAFT",
  verificationStatus: "NOT_VERIFIED",
  examType: "WORD",
  measurement: {
    durationSeconds: 600,
    wordMethod: "SPACE_SEPARATED",
    wordLength: 5,
    characterUnit: "GRAPHEME_CLUSTERS",
    includeSpaces: true,
    includePunctuation: true,
    normalization: "NFC",
  },
  scoring: {
    grossSpeedSource: "TYPED_UNITS",
    netSpeedSource: "CORRECT_UNITS",
    penaltyMethod: "NONE",
    penaltyValue: 0,
    accuracyMethod: "CORRECT_OVER_TYPED",
  },
  qualification: {
    minimumSpeed: null,
    maximumErrorPercentage: null,
    requireAllConditions: true,
  },
  resultFields: [
    "grossSpeed",
    "netSpeed",
    "accuracy",
    "errorCount",
    "qualificationStatus",
  ],
};
