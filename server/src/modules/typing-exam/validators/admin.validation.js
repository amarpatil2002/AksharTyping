import { z } from "zod";
import { LANGUAGES, KEYBOARD_LAYOUT_CODES } from "../config/constants.js";

const objectId = z
  .string()
  .regex(/^[\da-f]{24}$/i, "Must be a valid resource ID");

const examStatus = z.enum(["DRAFT", "ACTIVE", "INACTIVE"]);

const passageStatus = z.enum(["ACTIVE", "INACTIVE"]);

const examTypes = ["WORD", "CHARACTER", "HYBRID"];

const passageDifficulty = z.enum(["EASY", "MEDIUM", "HARD"]);

const languageSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .refine(
    (value) => LANGUAGES.includes(value) || value === "bilingual",
    "Unsupported typing language",
  );

const textMetadataSchema = z
  .object({
    language: languageSchema,

    script: z.string().trim().min(1).max(50),

    inputMethod: z
      .string()
      .trim()
      .min(1)
      .max(50)
      .transform((value) => value.toLowerCase()),

    // Layouts this exam allows. Used by the typing engine at test start.
    keyboardLayouts: z
      .array(z.enum(KEYBOARD_LAYOUT_CODES))
      .optional()
      .transform((list) => (list ? [...new Set(list)] : undefined)),

    unicodeNormalization: z
      .enum(["NFC", "NFD", "NFKC", "NFKD"])
      .optional()
      .default("NFC"),

    font: z.string().trim().min(1).max(80).nullable().optional(),
  })
  .strict();

// Settings used to calculate passage keystrokes for this exam.
const keystrokeRulesSchema = z
  .object({
    // CODE_POINT: every Unicode character is one keystroke
    // GRAPHEME: every visible unit is one keystroke
    unit: z.enum(["CODE_POINT", "GRAPHEME"]).optional(),

    countSpaces: z.boolean().optional(),
    countEnter: z.boolean().optional(),
    countDigits: z.boolean().optional(),
    countPunctuation: z.boolean().optional(),

    // ZWJ, ZWNJ and BOM are not key presses
    ignoreZeroWidth: z.boolean().optional(),

    // Standard word size
    keystrokesPerWord: z.number().int().min(1).max(20).optional(),
  })
  .strict();

const examFields = {
  name: z.string().trim().min(1).max(200),

  code: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .transform((value) => value.toUpperCase()),

  authority: z.string().trim().min(1).max(100),

  scope: z.enum(["CENTRAL", "STATE"]),

  state: z.string().trim().min(1).max(100),

  post: z.string().trim().min(1).max(150),

  examType: z.enum(examTypes),

  textMetadata: textMetadataSchema,

  keystrokeRules: keystrokeRulesSchema.optional(),

  durationSeconds: z.coerce.number().int().min(1).max(7200),

  status: examStatus.optional(),
};

const createExamBody = z.object(examFields).strict();

const updateExamBody = z
  .object(
    Object.fromEntries(
      Object.entries(examFields).map(([key, value]) => [key, value.optional()]),
    ),
  )
  .strict()
  .refine(
    (body) => Object.keys(body).length > 0,
    "At least one field is required",
  );

// wordCount, characterCount, keystrokeCount and estimatedDuration are
// computed server-side, so .strict() rejects them if a client sends them.
const createPassageBody = z
  .object({
    examId: objectId,

    title: z.string().trim().min(1).max(200),

    language: languageSchema,

    text: z.string().trim().min(20).max(30000),

    source: z.enum(["SYSTEM", "USER"]).optional().default("SYSTEM"),

    ownerId: objectId.optional().nullable(),

    guestAccess: z.boolean().optional().default(false),

    difficulty: passageDifficulty.optional().default("MEDIUM"),

    status: passageStatus.optional(),
  })
  .strict();

const examIdParams = z
  .object({
    examId: objectId,
  })
  .strict();

const passageIdParams = z
  .object({
    passageId: objectId,
  })
  .strict();

const examListQuery = z.object({}).strict();

const passageListQuery = z
  .object({
    examId: objectId.optional(),

    source: z.enum(["SYSTEM", "USER"]).optional(),

    status: passageStatus.optional(),

    ownerId: objectId.optional(),

    // Query strings arrive as "true" / "false".
    guestAccess: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
  })
  .strict();

const setExamStatusBody = z
  .object({
    status: examStatus,
  })
  .strict();

const setPassageStatusBody = z
  .object({
    status: passageStatus,
  })
  .strict();

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId");

// ======================================================
// Exam specification validators
// These mirror models/ExamSpecification.js field for field. Stored specs hold
// explicit nulls, so most optional fields also accept null (a full document
// read from the API can be sent back unchanged).
// ======================================================

const text = (max = 500) => z.string().trim().max(max).nullable().optional();
const num = () => z.number().min(0).nullable().optional();
const percent = () => z.number().min(0).max(100).nullable().optional();
const textList = (max = 5000, items = 100) =>
  z.array(z.string().trim().min(1).max(max)).max(items).optional();

// The platform has two candidate categories only.
//   OPEN     = General
//   RESERVED = SC / ST / OBC / SBC (and any other relaxed category)
const CATEGORY_GROUPS = ["OPEN", "RESERVED"];

const testTypeSchema = z.enum(["WORD", "CHARACTER", "HYBRID"]).nullable().optional();

const quickFactsSchema = z
  .object({
    officialName: text(),
    description: text(5000),
    examLevel: text(100),
    nature: text(100),
    totalDurationSeconds: num(),
    compensatoryTimeSeconds: num(),
    maximumMarks: num(),
    minimumPassingMarks: num(),
    language: text(50),
    testType: testTypeSchema,
  })
  .strict();

const typingRulesSchema = z
  .object({
    charactersPerWord: z.number().min(1).nullable().optional(),
    passageWordCount: z.number().min(1).nullable().optional(),
    keyboardLayout: text(100),
    fontFamily: text(100),
  })
  .strict();

const sectionSchema = z
  .object({
    name: z.string().trim().min(1).max(500),
    type: z.enum(["WORD", "CHARACTER", "HYBRID", "OTHER"]),
    sequence: z.number().int().min(1).optional(),
    durationSeconds: num(),
    maximumMarks: num(),
    description: text(5000),
  })
  .strict();

const testStructureSchema = z
  .object({
    description: text(5000),
    sections: z.array(sectionSchema).max(20).optional(),
  })
  .strict();

const speedRequirementSchema = z
  .object({
    post: text(),
    language: z.string().trim().min(1).max(50),
    testType: testTypeSchema,
    purpose: z.enum(["QUALIFYING_SPEED", "FULL_MARKS_BENCHMARK"]).optional(),
    speed: z
      .object({
        value: z.number().min(0),
        unit: z.enum(["WPM", "KDPH", "CPM", "CHARACTERS_PER_MINUTE"]),
      })
      .strict(),
    durationSeconds: num(),
    passage: z.object({ value: num(), unit: text(50) }).strict().optional(),
    description: text(5000),
  })
  .strict();

const scoringSchema = z
  .object({
    enabled: z.boolean().optional(),
    maximumMarks: num(),
    minimumPassingMarks: num(),
    marksPerCorrectWord: num(),
    marksPerCorrectCharacter: num(),
    formula: text(5000),
    formulaDescription: text(5000),
    calculationSteps: textList(),
    example: z
      .object({
        correctWords: num(),
        correctCharacters: num(),
        marksPerCorrectWord: num(),
        marksPerCorrectCharacter: num(),
        deductedMarks: num(),
        calculatedMarks: num(),
        explanation: text(5000),
      })
      .strict()
      .optional(),
    roundingMethod: z.enum(["NONE", "ROUND", "FLOOR", "CEIL"]).optional(),
    decimalPlaces: z.number().int().min(0).max(4).optional(),
    notes: textList(),
  })
  .strict();

// Mistake lists are plain labels, as stored (e.g. "Spacing error").
const errorCountingSchema = z
  .object({
    method: text(),
    fullMistakes: textList(),
    halfMistakes: textList(),
    formula: text(5000),
    formulaDescription: text(5000),
    decimalPlaces: z.number().int().min(0).max(4).optional(),
    notes: textList(),
  })
  .strict();

// One entry per candidate category: OPEN or RESERVED, once each.
const categoryLimitSchema = z
  .object({
    category: z.enum(CATEGORY_GROUPS),
    minimumMarks: num(),
    maximumErrorPercentage: percent(),
    description: text(5000),
  })
  .strict();

const qualificationSchema = z
  .object({
    mode: z.enum(["QUALIFYING_ONLY", "MARKS_BASED", "BOTH"]).nullable().optional(),
    minimumSpeed: z.object({ value: num(), unit: text(30) }).strict().optional(),
    minimumCorrectWords: num(),
    minimumAccuracyPercentage: percent(),
    maximumErrorPercentage: percent(),
    minimumMarks: num(),
    categoryLimits: z
      .array(categoryLimitSchema)
      .max(CATEGORY_GROUPS.length)
      .refine(
        (list) => new Set(list.map((c) => c.category)).size === list.length,
        "Each category (OPEN, RESERVED) can appear only once.",
      )
      .optional(),
    formula: text(5000),
    description: text(5000),
    notes: textList(),
  })
  .strict();

const interfaceRuleSchema = z
  .object({
    feature: z.string().trim().min(1).max(500),
    status: z.enum(["REQUIRED", "ALLOWED", "NOT_ALLOWED", "OPTIONAL"]).optional(),
    description: text(5000),
  })
  .strict();

const skillTestSchema = z
  .object({
    name: z.string().trim().min(1).max(500),
    type: text(100),
    durationSeconds: num(),
    maximumMarks: num(),
    requirements: z.record(z.string(), z.unknown()).optional(),
    description: text(5000),
  })
  .strict();

const officialSourceSchema = z
  .object({
    title: z.string().trim().min(1).max(500),
    url: z
      .string()
      .trim()
      .max(2048)
      .regex(/^https?:\/\/\S+$/i, "URL must start with http:// or https://")
      .nullable()
      .optional(),
    type: text(100),
    publishedAt: z.coerce.date().nullable().optional(),
    description: text(5000),
  })
  .strict();

const examSpecificationFieldsSchema = z
  .object({
    quickFacts: quickFactsSchema.optional(),
    typingRules: typingRulesSchema.optional(),
    testStructure: testStructureSchema.optional(),
    speedRequirements: z.array(speedRequirementSchema).max(50).optional(),
    scoring: scoringSchema.optional(),
    errorCounting: errorCountingSchema.optional(),
    qualification: qualificationSchema.optional(),
    interfaceRules: z.array(interfaceRuleSchema).max(50).optional(),
    skillTests: z.array(skillTestSchema).max(20).optional(),
    officialSources: z.array(officialSourceSchema).max(50).optional(),
    instructions: textList(1000),
    status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
    specVersion: z.number().int().min(1).optional(),
  })
  .strict();

const createExamSpecificationSchema = z
  .object({
    examId: objectIdSchema,
  })
  .merge(examSpecificationFieldsSchema);

const updateExamSpecificationSchema = examSpecificationFieldsSchema;


export {
  createExamBody,
  updateExamBody,
  createPassageBody,
  examIdParams,
  passageIdParams,
  examListQuery,
  passageListQuery,
  setExamStatusBody,
  setPassageStatusBody,
  createExamSpecificationSchema,
  updateExamSpecificationSchema,
};
