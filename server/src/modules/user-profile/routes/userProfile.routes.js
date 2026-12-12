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

// Authentication and normal-user authorization
router.use(verifyToken);
router.use(requireNormalUser);

// Complete profile
router.get("/profile", handle(getCompleteProfile));

// Account information
router.patch(
  "/profile/account",
  validateRequest(updateUserSchema, "body"),
  handle(updateUserAccount),
);

// Personal profile
router.get("/profile/personal", handle(getPersonalProfile));

router.patch(
  "/profile/personal",
  validateRequest(updatePersonalProfileSchema, "body"),
  handle(updatePersonalProfile),
);

// Candidate profile
router.get("/profile/candidate", handle(getCandidateProfile));

router.patch(
  "/profile/candidate",
  validateRequest(updateCandidateProfileSchema, "body"),
  handle(updateCandidateProfile),
);

// Avatar upload route should be added separately
// after implementing the avatar controller and upload middleware.
router.get("/profile/avatar", handle(getAvatar));

// router.patch("/profile/avatar", uploadAvatar.single("avatar"), updateAvatar);

router.delete("/profile/avatar", handle(removeAvatar));

export default router;
