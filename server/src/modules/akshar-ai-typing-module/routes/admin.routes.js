import { Router } from "express";
import { requireAdminSession } from "../../../middleware/requireAdminSession.js";
import { validateRequest } from "../../../middleware/validateRequest.js";
import * as controller from "../controllers/admin.controller.js";
import {
  createExamBody,
  updateExamBody,
  createPassageBody,
  examIdParams,
  passageIdParams,
  examListQuery,
  passageListQuery,
  setExamStatusBody,
  setPassageStatusBody,
  updateExamSpecificationSchema,
  createExamSpecificationSchema,
} from "../validators/admin.validation.js";

const router = Router();
const handle = (controllerAction) => (req, res, next) =>
  Promise.resolve(controllerAction(req, res, next)).catch(next);

// router.use(requireAdminSession);

router.post(
  "/exams",
  validateRequest(createExamBody),
  handle(controller.createExam),
);
router.get(
  "/exams",
  validateRequest(examListQuery, "query"),
  handle(controller.listExams),
);
router.get(
  "/exams/:examId",
  validateRequest(examIdParams, "params"),
  handle(controller.getExam),
);
router.patch(
  "/exams/:examId",
  validateRequest(examIdParams, "params"),
  validateRequest(updateExamBody),
  handle(controller.updateExam),
);
router.patch(
  "/exams/:examId/status",
  validateRequest(examIdParams, "params"),
  validateRequest(setExamStatusBody),
  handle(controller.setExamStatus),
);
router.delete(
  "/exams/:examId",
  validateRequest(examIdParams, "params"),
  handle(controller.deleteExam),
);
router.post(
  "/passages",
  validateRequest(createPassageBody),
  handle(controller.createPassage),
);
router.get(
  "/passages",
  validateRequest(passageListQuery, "query"),
  handle(controller.listPassages),
);
router.patch(
  "/passages/:passageId/status",
  validateRequest(passageIdParams, "params"),
  validateRequest(setPassageStatusBody),
  handle(controller.setPassageStatus),
);

router.post(
  "/examSpecifications",
  validateRequest(createExamSpecificationSchema),
  handle(controller.createExamSpecification),
);

router.get("/examSpecifications", controller.getExamSpecifications);
router.get("/examSpecifications/:examId", controller.getExamSpecification);
router.patch(
  "/examSpecifications/:examId",
  validateRequest(updateExamSpecificationSchema),
  handle(controller.updateExamSpecification),
);
router.delete(
  "/examSpecifications/:examId",
  handle(controller.deleteExamSpecification),
);

export default router;
