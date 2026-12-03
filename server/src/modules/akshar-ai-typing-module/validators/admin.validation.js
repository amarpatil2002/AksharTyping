import { z } from "zod";
import { TYPING_LANGUAGES } from "../../../constant/typing.constants.js";
import {
  getExamConfig,
  hasExamEngine,
} from "../engines/examCalculation.engine.js";

const objectId = z
  .string()
  .regex(/^[\da-f]{24}$/i, "Must be a valid resource ID");

const examStatus = z.enum(["DRAFT", "ACTIVE", "INACTIVE"]);

const passageStatus = z.enum(["ACTIVE", "INACTIVE"]);

const examTypes = ["WORD", "CHARACTER", "HYBRID"];

const supportedLanguageNames = Object.keys(TYPING_LANGUAGES);

const languageSchema = z
  .string()
  .trim()
  .transform((value) => value.toLowerCase())
  .refine(
    (value) => supportedLanguageNames.includes(value) || value === "bilingual",
    "Unsupported typing language",
  );

const examFields = {
  name: z.string().trim().min(1).max(200),

  code: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .transform((value) => value.toUpperCase()),

  authority: z.string().trim().min(1).max(100),

  post: z.string().trim().min(1).max(150),

  language: languageSchema,

  examType: z.enum(examTypes),

  durationSeconds: z.coerce.number().int().min(1).max(7200),

  engineId: z.string().trim().min(1).max(200),

  status: examStatus.optional(),
};

function validateExamConfiguration(body, ctx) {
  if (!body.engineId) {
    return;
  }

  if (!hasExamEngine(body.engineId)) {
    ctx.addIssue({
      code: "custom",
      path: ["engineId"],
      message: "Unknown exam engine",
    });

    return;
  }

  const examConfig = getExamConfig(body.engineId);

  const checks = [
    ["language", examConfig.language],
    ["examType", examConfig.examType],
    ["durationSeconds", examConfig.durationSeconds],
  ];

  for (const [field, expected] of checks) {
    if (body[field] !== undefined && body[field] !== expected) {
      ctx.addIssue({
        code: "custom",
        path: [field],
        message: `${field} must match the selected exam engine (${expected})`,
      });
    }
  }
}

const createExamBody = z
  .object(examFields)
  .strict()
  .superRefine((body, ctx) => {
    validateExamConfiguration(body, ctx);
  });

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
  )
  .superRefine((body, ctx) => {
    const configurationFields = [
      "engineId",
      "language",
      "examType",
      "durationSeconds",
    ];

    const changingConfiguration = configurationFields.some(
      (field) => body[field] !== undefined,
    );

    if (
      changingConfiguration &&
      configurationFields.some((field) => body[field] === undefined)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["engineId"],
        message:
          "When changing the exam engine, provide all engine-bound fields",
      });

      return;
    }

    validateExamConfiguration(body, ctx);
  });

const createPassageBody = z
  .object({
    examId: objectId,

    title: z.string().trim().min(1).max(200),

    language: languageSchema,

    text: z.string().trim().min(20).max(30000),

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
};
