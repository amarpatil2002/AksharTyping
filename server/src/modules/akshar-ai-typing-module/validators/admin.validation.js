import { z } from "zod";
import { LANGUAGES } from "../../../constant/typing.constants.js";

const objectId = z
  .string()
  .regex(/^[\da-f]{24}$/i, "Must be a valid resource ID");

const examStatus = z.enum(["DRAFT", "ACTIVE", "INACTIVE"]);

const passageStatus = z.enum(["ACTIVE", "INACTIVE"]);

const examTypes = ["WORD", "CHARACTER", "HYBRID"];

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

    unicodeNormalization: z
      .enum(["NFC", "NFD", "NFKC", "NFKD"])
      .optional()
      .default("NFC"),

    font: z.string().trim().min(1).max(80).nullable().optional(),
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

const createPassageBody = z
  .object({
    examId: objectId,

    title: z.string().trim().min(1).max(200),

    language: languageSchema,

    text: z.string().trim().min(20).max(30000),

    source: z.enum(["SYSTEM", "USER"]).optional().default("SYSTEM"),

    ownerId: objectId.optional().nullable(),

    guestAccess: z.boolean().optional().default(false),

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

const quickFactsSchema = z
  .object({
    officialName: z.string().trim().max(500).optional(),

    interface: z.string().trim().max(200).optional(),

    nature: z.string().trim().max(100).optional(),

    errorPrecision: z.number().min(0).max(10).optional(),
  })
  .strict();

const speedRequirementSchema = z
  .object({
    post: z.string().trim().max(200).optional(),

    language: z.string().trim().max(50).optional(),

    testType: z.string().trim().max(100).optional(),

    speed: z
      .object({
        value: z.number().nonnegative(),
        unit: z.string().trim().max(50),
      })
      .strict()
      .optional(),

    durationSeconds: z.number().int().positive().optional(),

    passage: z
      .object({
        value: z.union([z.number().nonnegative(), z.string().trim().max(100)]),
        unit: z.string().trim().max(50),
      })
      .strict()
      .optional(),
  })
  .strict();

const interfaceRuleSchema = z
  .object({
    feature: z.string().trim().min(1).max(200),

    status: z.string().trim().min(1).max(100),

    description: z.string().trim().max(1000).optional(),
  })
  .strict();

const mistakeSchema = z
  .object({
    code: z.string().trim().min(1).max(100),

    label: z.string().trim().min(1).max(500),

    deduction: z.number().nonnegative().optional(),
  })
  .strict();

const errorCountingSchema = z
  .object({
    fullMistakes: z.array(mistakeSchema).optional(),

    halfMistakes: z.array(mistakeSchema).optional(),

    formula: z.record(z.string(), z.string()).optional(),

    decimalPlaces: z.number().int().min(0).max(10).optional(),

    notes: z.array(z.string().trim().min(1).max(1000)).optional(),
  })
  .strict();

const categoryLimitSchema = z
  .object({
    categories: z.array(z.string().trim().min(1).max(50)).min(1),

    maximumErrorPercentage: z.number().min(0).max(100),
  })
  .strict();

const skillTestSchema = z
  .object({
    name: z.string().trim().min(1).max(200),

    type: z.string().trim().min(1).max(100),

    durationSeconds: z.number().int().positive().optional(),

    requirements: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const officialSourceSchema = z
  .object({
    title: z.string().trim().min(1).max(200),

    url: z.string().url().max(2000),

    type: z.string().trim().max(50).optional(),
  })
  .strict();

const faqSchema = z
  .object({
    question: z.string().trim().min(1).max(500),

    answer: z.string().trim().min(1).max(3000),
  })
  .strict();

const examSpecificationFieldsSchema = z
  .object({
    quickFacts: quickFactsSchema.optional(),

    speedRequirements: z.array(speedRequirementSchema).optional(),

    interfaceRules: z.array(interfaceRuleSchema).optional(),

    errorCounting: errorCountingSchema.optional(),

    categoryLimits: z.array(categoryLimitSchema).optional(),

    skillTests: z.array(skillTestSchema).optional(),

    officialSources: z.array(officialSourceSchema).optional(),

    faq: z.array(faqSchema).optional(),

    instructions: z.array(z.string().trim().min(1).max(1000)).optional(),

    status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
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
