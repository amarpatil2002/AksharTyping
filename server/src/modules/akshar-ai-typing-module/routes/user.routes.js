import { Router } from "express";
import {
  optionalVerifyToken,
  verifyToken,
} from "../../../middleware/verifyToken.js";
import { requireRole } from "../../../middleware/requireRole.js";
import { validateRequest } from "../../../middleware/validateRequest.js";
import * as controller from "../controllers/user.controller.js";
import {
  startAttemptBody,
  submitAttemptBody,
  attemptIdParams,
  passageListQuery,
} from "../validators/user.validation.js";

const router = Router();
const handle = (controllerAction) => (req, res, next) =>
  Promise.resolve(controllerAction(req, res, next)).catch(next);

router.get("/exams", handle(controller.listActiveExams));

router.get(
  "/exams/exam-specifications",
  handle(controller.getExamSpecifications),
);

router.get(
  "/exams/exam-specifications/:examId",
  handle(controller.getExamSpecification),
);

router.get(
  "/passages",
  validateRequest(passageListQuery, "query"),
  handle(controller.listActivePassages),
);

// Demo route
router.post(
  "/demo/start",
  (req, res, next) => {
    req.isDemo = true;
    next();
  },
  validateRequest(startAttemptBody),
  handle(controller.startAttempt),
);

router.post(
  "/attempts/:attemptId/submit",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  validateRequest(submitAttemptBody),
  handle(controller.submitAttempt),
);

router.use(verifyToken, requireRole("user"));

router.post(
  "/attempts/start",
  (req, res, next) => {
    req.isDemo = false;
    next();
  },
  validateRequest(startAttemptBody),
  handle(controller.startAttempt),
);

router.delete(
  "/demo/:attemptId/cleanup",
  validateRequest(attemptIdParams, "params"),
  handle(controller.cleanupDemoAttempt),
);

router.get(
  "/attempts/:attemptId",
  validateRequest(attemptIdParams, "params"),
  handle(controller.getAttempt),
);

router.get(
  "/results/:attemptId",
  validateRequest(attemptIdParams, "params"),
  handle(controller.getResult),
);

export default router;
