import { Router } from "express";
import asyncHandler from "../../../utils/asyncHandler.js";

import {
  getCompleteProfile,
  getPersonalProfile,
  updateUserAccount,
  updatePersonalProfile,
  getCandidateProfile,
  updateCandidateProfile,
  getAvatar,
  updateAvatar,
  removeAvatar,
} from "../controllers/userProfile.controller.js";

import { verifyToken } from "../../../middleware/verifyToken.js";
import { validateRequest } from "../../../middleware/validateRequest.js";

import {
  updateUserSchema,
  updatePersonalProfileSchema,
  updateCandidateProfileSchema,
} from "../validations/userProfile.validation.js";

// Import your actual avatar upload middleware here.
// Example:
// import { uploadAvatar } from "../../../middleware/uploadAvatar.js";

const router = Router();
const handle = asyncHandler;

// Normal user authorization
const requireNormalUser = (req, res, next) => {
  if (req.user?.role !== "user") {
    return res.status(403).json({
      success: false,
      message: "Access denied. A normal user account is required.",
    });
  }

  next();
};

// Authentication and authorization
router.use(verifyToken);
router.use(requireNormalUser);

// Complete profile
router.get("/profile", handle(getCompleteProfile));

// Account information
// Only name is editable. Email is rejected by strict validation.
router.patch(
  "/profile/account",
  validateRequest(updateUserSchema, "body"),
  handle(updateUserAccount),
);

// Personal information
router.get("/profile/personal", handle(getPersonalProfile));

router.patch(
  "/profile/personal",
  validateRequest(updatePersonalProfileSchema, "body"),
  handle(updatePersonalProfile),
);

// Candidate information
router.get("/profile/candidate", handle(getCandidateProfile));

router.patch(
  "/profile/candidate",
  validateRequest(updateCandidateProfileSchema, "body"),
  handle(updateCandidateProfile),
);

// Avatar
router.get("/profile/avatar", handle(getAvatar));

// Enable after importing your configured uploadAvatar middleware.
// router.patch(
//   "/profile/avatar",
//   uploadAvatar.single("avatar"),
//   handle(updateAvatar),
// );

router.delete("/profile/avatar", handle(removeAvatar));

export default router;
