import TypingExam from "../models/TypingExam.js";
import TypingPassage from "../models/TypingPassage.js";
import ExamSpecification from "../models/ExamSpecification.js";
import mongoose from "mongoose";
import { validateExamAgainstEngine } from "../engines/examCalculation.engine.js";
import { fail, ok } from "../utils/http.js";
import {
  getPagination,
  getPaginationMeta,
  paginate,
} from "../../../utils/pagination.js";

/**
 * Count words in a passage (whitespace separated).
 */
function countWords(text) {
  return text.trim().split(/\s+/u).filter(Boolean).length;
}

const graphemeSegmenter = new Intl.Segmenter(undefined, {
  granularity: "grapheme",
});

/**
 * Count keystrokes for a passage using the exam's textMetadata and
 * keystrokeRules. The same logic works for every Unicode-based language.
 *
 * CODE_POINT: every Unicode character is one keystroke (halant counts).
 * GRAPHEME:   every visible unit is one keystroke (क्ष = 1).
 */
function countKeystrokes(text, exam) {
  const rules = exam.keystrokeRules ?? {};
  const normalization = exam.textMetadata?.unicodeNormalization ?? "NFC";

  const {
    unit = "CODE_POINT",
    countSpaces = true,
    countEnter = true,
    countDigits = true,
    countPunctuation = true,
    ignoreZeroWidth = true,
  } = rules;

  let cleaned = text.normalize(normalization).replace(/\r\n?/g, "\n");

  // ZWJ, ZWNJ and BOM are not key presses.
  if (ignoreZeroWidth) {
    cleaned = cleaned.replace(/[\u200B-\u200D\uFEFF]/g, "");
  }

  const units =
    unit === "GRAPHEME"
      ? [...graphemeSegmenter.segment(cleaned)].map((s) => s.segment)
      : [...cleaned];

  let count = 0;

  for (const ch of units) {
    if (ch === "\n") {
      if (countEnter) count++;
    } else if (/^\s+$/u.test(ch)) {
      if (countSpaces) count++;
    } else if (/^\p{N}$/u.test(ch)) {
      if (countDigits) count++;
    } else if (/^[\p{P}\p{S}]$/u.test(ch)) {
      if (countPunctuation) count++;
    } else {
      count++;
    }
  }

  return count;
}

/**
 * Derive the stats stored on a passage from its text and its exam's rules.
 * The text is normalized with the exam's unicodeNormalization.
 */
function buildPassageStats(text, exam) {
  const normalization = exam.textMetadata?.unicodeNormalization ?? "NFC";
  const normalized = text.normalize(normalization);

  return {
    text: normalized,
    wordCount: countWords(normalized),
    characterCount: [...normalized].length,
    keystrokeCount: countKeystrokes(normalized, exam),
  };
}

/**
 * Create a new typing exam.
 */
export async function createExam(req, res) {
  const problems = validateExamAgainstEngine(req.validatedBody);

  if (problems.length) {
    return fail(res, 400, "Exam does not match its exam engine", problems);
  }

  const exam = await TypingExam.create(req.validatedBody);

  return ok(res, exam, 201);
}

/**
 * List all typing exams.
 */

export async function listExams(req, res) {
  const { page, limit } = req.validatedQuery;

  const result = await paginate(TypingExam, {
    page,
    limit,
    sort: { createdAt: -1, _id: -1 },
  });

  return ok(res, result);
}

/**
 * Get a typing exam by ID.
 */
export async function getExam(req, res) {
  const { examId } = req.validatedParams;

  const exam = await TypingExam.findById(examId).lean();

  if (!exam) {
    return fail(res, 404, "Exam not found");
  }

  return ok(res, exam);
}

/**
 * Update a typing exam.
 *
 * When the counting settings change (keystrokeRules or
 * textMetadata.unicodeNormalization), the stored counts of every passage
 * in the exam are recalculated.
 */
export async function updateExam(req, res) {
  const { examId } = req.validatedParams;

  const updateData = { ...req.validatedBody };

  // Re-check against the exam engine using the merged exam.
  {
    const current = await TypingExam.findById(examId)
      .select("code examType durationSeconds textMetadata")
      .lean();

    if (!current) {
      return fail(res, 404, "Exam not found");
    }

    const problems = validateExamAgainstEngine({
      ...current,
      ...req.validatedBody,
      textMetadata: { ...current.textMetadata, ...req.validatedBody.textMetadata },
    });

    if (problems.length) {
      return fail(res, 400, "Exam does not match its exam engine", problems);
    }
  }

  // Merge nested objects instead of replacing them.
  if (req.validatedBody.textMetadata || req.validatedBody.keystrokeRules) {
    const currentExam = await TypingExam.findById(examId)
      .select("textMetadata keystrokeRules")
      .lean();

    if (!currentExam) {
      return fail(res, 404, "Exam not found");
    }

    if (req.validatedBody.textMetadata) {
      updateData.textMetadata = {
        ...currentExam.textMetadata,
        ...req.validatedBody.textMetadata,
      };
    }

    if (req.validatedBody.keystrokeRules) {
      updateData.keystrokeRules = {
        ...currentExam.keystrokeRules,
        ...req.validatedBody.keystrokeRules,
      };
    }
  }

  const exam = await TypingExam.findByIdAndUpdate(
    examId,
    { $set: updateData },
    {
      new: true,
      runValidators: true,
      context: "query",
    },
  ).lean();

  if (!exam) {
    return fail(res, 404, "Exam not found");
  }

  // Counting settings changed, so stored passage counts are stale.
  const needsRecount =
    req.validatedBody.keystrokeRules ||
    req.validatedBody.textMetadata?.unicodeNormalization;

  if (needsRecount) {
    const passages = await TypingPassage.find({ examId }).select("text").lean();

    if (passages.length) {
      await TypingPassage.bulkWrite(
        passages.map((p) => ({
          updateOne: {
            filter: { _id: p._id },
            update: { $set: buildPassageStats(p.text, exam) },
          },
        })),
      );
    }
  }

  return ok(res, exam);
}

/**
 * Update exam status.
 */
export async function setExamStatus(req, res) {
  const { examId } = req.validatedParams;

  const exam = await TypingExam.findByIdAndUpdate(
    examId,
    {
      $set: req.validatedBody,
    },
    {
      new: true,
      runValidators: true,
      context: "query",
    },
  ).lean();

  if (!exam) {
    return fail(res, 404, "Exam not found");
  }

  return ok(res, exam);
}

/**
 * Delete an exam and all passages belonging to it.
 */
export async function deleteExam(req, res) {
  const { examId } = req.validatedParams;

  const exam = await TypingExam.findByIdAndDelete(examId);

  if (!exam) {
    return fail(res, 404, "Exam not found");
  }

  await TypingPassage.deleteMany({
    examId: exam._id,
  });

  return ok(res, {
    deleted: true,
    examId: exam._id,
  });
}

/**
 * Create a typing passage.
 *
 * The passage language must match the exam language.
 * wordCount / characterCount / keystrokeCount are always computed
 * server-side from the exam's keystrokeRules.
 */
export async function createPassage(req, res) {
  const body = req.validatedBody;

  const exam = await TypingExam.findById(body.examId)
    .select("_id status durationSeconds textMetadata keystrokeRules")
    .lean();

  if (!exam) {
    return fail(res, 404, "Exam not found");
  }

  const examLanguage = exam.textMetadata?.language;

  if (examLanguage && examLanguage !== body.language?.trim().toLowerCase()) {
    return fail(res, 422, "Passage language must match exam language");
  }

  const source = body.source ?? "SYSTEM";
  const ownerId = body.ownerId ?? req.user?._id ?? null;

  if (source === "USER" && !ownerId) {
    return fail(res, 422, "ownerId is required for user-created passages");
  }

  const passage = await TypingPassage.create({
    ...body,
    ...buildPassageStats(body.text, exam),
    source,
    ownerId: source === "USER" ? ownerId : null,
    guestAccess: body.guestAccess ?? false,
    // Always taken from the exam, any client value is overridden.
    estimatedDuration: exam.durationSeconds ?? 0,
  });

  return ok(res, passage, 201);
}

/**
 * List typing passages.
 * Optional filters: examId, source, status, guestAccess, ownerId.
 */
export async function listPassages(req, res) {
  const { examId, source, status, guestAccess, ownerId } = req.validatedQuery;

  const query = {};

  if (examId) query.examId = examId;
  if (source) query.source = source;
  if (status) query.status = status;
  if (ownerId) query.ownerId = ownerId;
  if (typeof guestAccess === "boolean") query.guestAccess = guestAccess;

  const passages = await TypingPassage.find(query)
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  return ok(res, passages);
}

/**
 * Update passage status.
 */
export async function setPassageStatus(req, res) {
  const { passageId } = req.validatedParams;

  const passage = await TypingPassage.findByIdAndUpdate(
    passageId,
    {
      $set: req.validatedBody,
    },
    {
      new: true,
      runValidators: true,
      context: "query",
    },
  ).lean();

  if (!passage) {
    return fail(res, 404, "Passage not found");
  }

  return ok(res, passage);
}

/**
 * Create specification
 *
 * POST /api/v1/admin/exam-specifications
 */
export async function createExamSpecification(req, res, next) {
  try {
    const { examId } = req.body;

    if (!examId) {
      return res.status(400).json({
        success: false,
        message: "examId is required",
      });
    }

    if (!mongoose.isValidObjectId(examId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examId",
      });
    }

    const existing = await ExamSpecification.findOne({
      examId,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Exam specification already exists",
      });
    }

    const specification = await ExamSpecification.create({
      ...req.body,
      examId,
    });

    return res.status(201).json({
      success: true,
      message: "Exam specification created successfully",
      data: specification,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get all specifications
 *
 * GET /api/v1/admin/exam-specifications
 */
export async function getExamSpecifications(req, res, next) {
  try {
    const { page, limit, skip } = getPagination(req.query);

    const [result] = await ExamSpecification.aggregate([
      {
        $lookup: {
          from: "typingexams",
          localField: "examId",
          foreignField: "_id",
          as: "exam",
        },
      },

      {
        $unwind: {
          path: "$exam",
          preserveNullAndEmptyArrays: false,
        },
      },

      {
        $sort: {
          createdAt: -1,
          _id: -1,
        },
      },

      {
        $facet: {
          data: [{ $skip: skip }, { $limit: limit }],

          metadata: [
            {
              $count: "total",
            },
          ],
        },
      },
    ]);

    const total = result.metadata[0]?.total || 0;

    return res.status(200).json({
      success: true,
      data: result.data,
      pagination: getPaginationMeta(page, limit, total),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get specification by examId
 *
 * GET /api/v1/admin/exam-specifications/:examId
 */
export async function getExamSpecification(req, res, next) {
  try {
    const { examId } = req.params;

    if (!mongoose.isValidObjectId(examId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examId",
      });
    }

    const specification = await ExamSpecification.aggregate([
      {
        $match: {
          examId: new mongoose.Types.ObjectId(examId),
        },
      },

      {
        $lookup: {
          from: "typingexams",
          localField: "examId",
          foreignField: "_id",
          as: "exam",
        },
      },

      {
        $unwind: {
          path: "$exam",
          preserveNullAndEmptyArrays: false,
        },
      },

      {
        $limit: 1,
      },
    ]);

    if (!specification.length) {
      return res.status(404).json({
        success: false,
        message: "Exam specification not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: specification[0],
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update specification by examId
 *
 * PATCH /api/v1/admin/exam-specifications/:examId
 */
export async function updateExamSpecification(req, res, next) {
  try {
    const { examId } = req.params;

    if (!mongoose.isValidObjectId(examId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examId",
      });
    }

    const updateData = {
      ...req.body,
    };

    // examId is the relationship key and must not be changed.
    delete updateData.examId;

    const specification = await ExamSpecification.findOneAndUpdate(
      { examId },
      {
        $set: updateData,
      },
      {
        new: true,
        runValidators: true,
      },
    ).lean();

    if (!specification) {
      return res.status(404).json({
        success: false,
        message: "Exam specification not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Exam specification updated successfully",
      data: specification,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete specification by examId
 *
 * DELETE /api/v1/admin/exam-specifications/:examId
 */
export async function deleteExamSpecification(req, res, next) {
  try {
    const { examId } = req.params;

    if (!mongoose.isValidObjectId(examId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examId",
      });
    }

    const specification = await ExamSpecification.findOneAndDelete({
      examId,
    });

    if (!specification) {
      return res.status(404).json({
        success: false,
        message: "Exam specification not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Exam specification deleted successfully",
    });
  } catch (error) {
    next(error);
  }
}
