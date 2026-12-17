import { Router } from "express";
import asyncHandler from "../../../utils/asyncHandler.js";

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
  createCustomPassageBody,
  customPassageIdParams,
  customPassageListQuery,
} from "../validators/user.validation.js";

const router = Router();
const handle = asyncHandler;

/**
 * =========================================================
 * PUBLIC EXAM APIs
 * =========================================================
 */

// Active exams
router.get("/exams", handle(controller.listActiveExams));

router.get("/exams/exam-details/:examId", handle(controller.getExamDetails));

// Exam specifications
router.get(
  "/exams/exam-specifications",
  handle(controller.getExamSpecifications),
);

router.get(
  "/exams/exam-specifications/:examId",
  handle(controller.getExamSpecification),
);

// Active passages
router.get(
  "/passages",
  validateRequest(passageListQuery, "query"),
  handle(controller.listActivePassages),
);

/**
 * =========================================================
 * CUSTOM PASSAGES — AUTHENTICATED USERS ONLY
 * (create, list, get one, delete — no update)
 * =========================================================
 */

// Create custom passage
router.post(
  "/custom-passages",
  verifyToken,
  validateRequest(createCustomPassageBody),
  handle(controller.createCustomPassage),
);

// List my custom passages
router.get(
  "/custom-passages",
  verifyToken,
  validateRequest(customPassageListQuery, "query"),
  handle(controller.listMyCustomPassages),
);

// Get one of my custom passages
router.get(
  "/custom-passages/:passageId",
  verifyToken,
  validateRequest(customPassageIdParams, "params"),
  handle(controller.getCustomPassage),
);

// Delete one of my custom passages
router.delete(
  "/custom-passages/:passageId",
  verifyToken,
  validateRequest(customPassageIdParams, "params"),
  handle(controller.deleteCustomPassage),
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
  handle(controller.startAttempt),
);

// Submit demo or authenticated attempt
router.post(
  "/attempts/:attemptId/submit",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  validateRequest(submitAttemptBody),
  handle(controller.submitAttempt),
);

// Get result summary
router.get(
  "/:attemptId/result",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  handle(controller.getResultSummary),
);

// Get result analytics
router.get(
  "/:attemptId/analytics",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  handle(controller.getResultAnalytics),
);

// Get stored analytics
router.get(
  "/:attemptId/stored-analytics",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  handle(controller.getStoredResultAnalytics),
);

// Get individual result details
router.get(
  "/:attemptId/detail-result",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  validateRequest(resultDetailsQuery, "query"),
  authorizeAttemptAccess,
  handle(controller.getResultDetails),
);

// Complete result view — clears guest demo cookie
// Call only after all result and detail requests are finished.
router.post(
  "/result/:attemptId/complete",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  handle(controller.completeResultView),
);

// Get attempt — guest or authenticated demo access
router.get(
  "/attempts/:attemptId",
  optionalVerifyToken,
  validateRequest(attemptIdParams, "params"),
  authorizeAttemptAccess,
  handle(controller.getAttempt),
);

export default router;
