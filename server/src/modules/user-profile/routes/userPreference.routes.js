import { Router } from "express";

import {
  getUserPreferences,
  updateTypingPreferences,
  updateNotificationPreferences,
  updateAppearancePreferences,
} from "../controllers/userPreference.controller.js";

import { verifyToken } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validateRequest.js";

import {
  updateTypingPreferencesSchema,
  updateNotificationPreferencesSchema,
  updateAppearancePreferencesSchema,
} from "../validations/userPreference.validation.js";

const router = Router();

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

router.get("/preferences", getUserPreferences);

router.patch(
  "/preferences/typing",
  validateRequest(updateTypingPreferencesSchema, "body"),
  updateTypingPreferences,
);

router.patch(
  "/preferences/notifications",
  validateRequest(updateNotificationPreferencesSchema, "body"),
  updateNotificationPreferences,
);

router.patch(
  "/preferences/appearance",
  validateRequest(updateAppearancePreferencesSchema, "body"),
  updateAppearancePreferences,
);

export default router;
