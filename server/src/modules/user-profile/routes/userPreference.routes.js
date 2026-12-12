import { Router } from "express";
import asyncHandler from "../../../utils/asyncHandler.js";

import {
  getUserPreferences,
  updateTypingPreferences,
  updateNotificationPreferences,
  updateAppearancePreferences,
} from "../controllers/userPreference.controller.js";

import { verifyToken } from "../../../middleware/verifyToken.js";
import { validateRequest } from "../../../middleware/validateRequest.js";

import {
  updateTypingPreferencesSchema,
  updateNotificationPreferencesSchema,
  updateAppearancePreferencesSchema,
} from "../validations/userPreference.validation.js";

const router = Router();
const handle = asyncHandler;

const requireNormalUser = (req, res, next) => {
  if (req.user?.role !== "user") {
    return res.status(403).json({
      success: false,
      message: "Access denied. A normal user account is required.",
    });
  }
  next();
};

router.use(verifyToken);
router.use(requireNormalUser);

router.get("/preferences", handle(getUserPreferences));

router.patch(
  "/preferences/typing",
  validateRequest(updateTypingPreferencesSchema, "body"),
  handle(updateTypingPreferences),
);

router.patch(
  "/preferences/notifications",
  validateRequest(updateNotificationPreferencesSchema, "body"),
  handle(updateNotificationPreferences),
);

router.patch(
  "/preferences/appearance",
  validateRequest(updateAppearancePreferencesSchema, "body"),
  handle(updateAppearancePreferences),
);

export default router;
