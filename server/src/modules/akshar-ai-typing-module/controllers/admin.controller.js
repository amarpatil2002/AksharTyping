import TypingExam from "../models/TypingExam.js";
import TypingPassage from "../models/TypingPassage.js";
import { fail, ok } from "../utils/http.js";

export async function createExam(req, res) {
  const exam = await TypingExam.create(req.validatedBody);
  return ok(res, exam, 201);
}
export async function listExams(_req, res) {
  const exams = await TypingExam.find().sort({ createdAt: -1 }).lean();
  return ok(res, exams);
}
export async function getExam(req, res) {
  const exam = await TypingExam.findById(req.validatedParams.examId).lean();
  if (!exam) return fail(res, 404, "Exam not found");
  return ok(res, exam);
}
export async function updateExam(req, res) {
  const exam = await TypingExam.findByIdAndUpdate(
    req.validatedParams.examId,
    { $set: req.validatedBody },
    { new: true, runValidators: true, context: "query" },
  ).lean();
  if (!exam) return fail(res, 404, "Exam not found");
  return ok(res, exam);
}
export async function setExamStatus(req, res) {
  const exam = await TypingExam.findByIdAndUpdate(
    req.validatedParams.examId,
    { $set: req.validatedBody },
    { new: true, runValidators: true, context: "query" },
  ).lean();
  if (!exam) return fail(res, 404, "Exam not found");
  return ok(res, exam);
}
export async function deleteExam(req, res) {
  const exam = await TypingExam.findByIdAndDelete(req.validatedParams.examId);
  if (!exam) return fail(res, 404, "Exam not found");
  await TypingPassage.deleteMany({ examId: exam._id });
  return ok(res, { deleted: true });
}
export async function createPassage(req, res) {
  const body = req.validatedBody;
  const exam = await TypingExam.findById(body.examId).select("language").lean();
  if (!exam) return fail(res, 404, "Exam not found");
  if (exam.language !== body.language)
    return fail(res, 422, "Passage language must match exam language");
  const passage = await TypingPassage.create(body);
  return ok(res, passage, 201);
}
export async function listPassages(req, res) {
  const { examId } = req.validatedQuery;
  const query = examId ? { examId } : {};
  const passages = await TypingPassage.find(query)
    .sort({ createdAt: -1 })
    .lean();
  return ok(res, passages);
}
export async function setPassageStatus(req, res) {
  const passage = await TypingPassage.findByIdAndUpdate(
    req.validatedParams.passageId,
    { $set: req.validatedBody },
    { new: true, runValidators: true, context: "query" },
  ).lean();
  if (!passage) return fail(res, 404, "Passage not found");
  return ok(res, passage);
}
