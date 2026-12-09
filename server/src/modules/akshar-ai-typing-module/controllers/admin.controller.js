import TypingExam from "../models/TypingExam.js";
import TypingPassage from "../models/TypingPassage.js";
import ExamSpecification from "../models/ExamSpecification.js";
import mongoose from "mongoose";
import {
  getExamConfig,
  hasExamEngine,
  MPSC_EXAMS,
} from "../engines/examCalculation.engine.js";
import { fail, ok } from "../utils/http.js";

function validateEngineData(examData) {
  if (!hasExamEngine(examData.code)) {
    return `No typing engine is configured for exam code ${examData.code}.`;
  }

  const engine = getExamConfig(examData.code);

  if (engine.language !== examData.textMetadata?.language) {
    return `Exam language must be ${engine.language} for this engine.`;
  }

  if (engine.examType !== examData.examType) {
    return `Exam type must be ${engine.examType} for this engine.`;
  }

  if (
    engine.durationSeconds &&
    engine.durationSeconds !== examData.durationSeconds
  ) {
    return `Exam duration must be ${engine.durationSeconds} seconds for this engine.`;
  }

  return null;
}

/**
 * Create a new typing exam.
 */
export async function createExam(req, res) {
  const engineError = validateEngineData(req.validatedBody);
  if (engineError) return fail(res, 422, engineError);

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
 */

export async function updateExam(req, res) {
  const { examId } = req.validatedParams;

  const currentExam = await TypingExam.findById(examId).lean();

  if (!currentExam) {
    return fail(res, 404, "Exam not found");
  }

  const updatedExamData = {
    ...currentExam,
    ...req.validatedBody,
    textMetadata: req.validatedBody.textMetadata
      ? {
          ...currentExam.textMetadata,
          ...req.validatedBody.textMetadata,
        }
      : currentExam.textMetadata,
  };

  const engineError = validateEngineData(updatedExamData);

  if (engineError) {
    return fail(res, 422, engineError);
  }

  const updateData = { ...req.validatedBody };

  if (req.validatedBody.textMetadata) {
    updateData.textMetadata = updatedExamData.textMetadata;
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
 */
export async function createPassage(req, res) {
  const body = req.validatedBody;

  const exam = await TypingExam.findById(body.examId)
    .select("_id language status")
    .lean();

  if (!exam) {
    return fail(res, 404, "Exam not found");
  }

  if (exam.language !== body.language) {
    return fail(res, 422, "Passage language must match exam language");
  }

  const mpscPolicy = MPSC_EXAMS[exam.code];
  if (mpscPolicy) {
    const passageWords = body.text.trim().split(/\s+/u).filter(Boolean).length;
    if (passageWords !== mpscPolicy.passageWords) {
      return fail(
        res,
        422,
        `This MPSC passage must contain exactly ${mpscPolicy.passageWords} words.`,
      );
    }
  }

  const passage = await TypingPassage.create(body);

  return ok(res, passage, 201);
}

/**
 * List typing passages.
 */
export async function listPassages(req, res) {
  const { examId } = req.validatedQuery;

  const query = examId ? { examId } : {};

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
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);

    const limit = Math.min(
      Math.max(Number.parseInt(req.query.limit, 10) || 10, 1),
      100,
    );

    const skip = (page - 1) * limit;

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
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page < Math.ceil(total / limit),
        hasPreviousPage: page > 1,
      },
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
