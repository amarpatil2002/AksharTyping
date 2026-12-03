import { Router } from "express";
import { verifyToken } from "../../../middleware/verifyToken.js";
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

router.use(verifyToken, requireRole("user"));

router.get("/exams", handle(controller.listActiveExams));
router.get(
  "/passages",
  validateRequest(passageListQuery, "query"),
  handle(controller.listActivePassages),
);
router.post(
  "/attempts/start",
  validateRequest(startAttemptBody),
  handle(controller.startAttempt),
);
router.get(
  "/attempts/:attemptId",
  validateRequest(attemptIdParams, "params"),
  handle(controller.getAttempt),
);
router.post(
  "/attempts/:attemptId/submit",
  validateRequest(attemptIdParams, "params"),
  validateRequest(submitAttemptBody),
  handle(controller.submitAttempt),
);
router.get(
  "/results/:attemptId",
  validateRequest(attemptIdParams, "params"),
  handle(controller.getResult),
);

export default router;
