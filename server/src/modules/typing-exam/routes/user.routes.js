import { Router } from "express";

import {
  verifyToken,
  optionalVerifyToken,
} from "../../../middleware/verifyToken.js";

import { requireRole } from "../../../middleware/requireRole.js";
import { validateRequest } from "../../../middleware/validateRequest.js";
import { authorizeAttemptAccess } from "../../../middleware/attemptAccess.js";

import * as controller from "../controllers/user.controller.js";

import {
  startAttemptBody,
  submitAttemptBody,
  attemptIdParams,
  passageListQuery,
  resultDetailsQuery,
} from "../validators/user.validation.js";

const router = Router();

/**
 * =========================================================
 * PUBLIC EXAM APIs
 * =========================================================
 */

// Active exams
router.get("/exams", controller.listActiveExams);

router.get("/exams/exam-details/:examId", controller.getExamDetails);

// Exam specifications
router.get("/exams/exam-specifications", controller.getExamSpecifications);

router.get(
  "/exams/exam-specifications/:examId",
  controller.getExamSpecification,
);

// Active passages
router.get(
  "/passages",
  validateRequest(passageListQuery, "query"),
  controller.listActivePassages,
);

/**
 * =========================================================
 * DEMO APIs — GUEST + AUTHENTICATED USERS
 * =========================================================
 */

// Start demo or actual attempt
router.post(
  "/attempts/start",
  optionalVerifyToken,
  validateRequest(startAttemptBody),
  controller.startAttempt,
);

// Submit demo or authenticated attempt
router.post(
  "/attempts/:attemptId/submit",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  validateRequest(submitAttemptBody),
  controller.submitAttempt,
);

// Get result summary
router.get(
  "/:attemptId/result",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  controller.getResultSummary,
);

// Get result analytics
router.get(
  "/:attemptId/analytics",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  controller.getResultAnalytics,
);

// Get stored analytics
router.get(
  "/:attemptId/stored-analytics",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  controller.getStoredResultAnalytics,
);

// Get individual result details
router.get(
  "/:attemptId/detail-result",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  validateRequest(resultDetailsQuery, "query"),
  authorizeAttemptAccess,
  controller.getResultDetails,
);

// Complete result view — clears guest demo cookie
// Call only after all result and detail requests are finished.
router.post(
  "/result/:attemptId/complete",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  controller.completeResultView,
);

// Get attempt — guest or authenticated demo access
router.get(
  "/attempts/:attemptId",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  controller.getAttempt,
);

export default router;
