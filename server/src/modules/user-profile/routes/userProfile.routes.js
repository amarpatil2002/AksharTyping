import { Router } from "express";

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
router.get("/profile", getCompleteProfile);

// Account information
router.patch(
  "/profile/account",
  validateRequest(updateUserSchema, "body"),
  updateUserAccount,
);

// Personal profile
router.get("/profile/personal", getPersonalProfile);

router.patch(
  "/profile/personal",
  validateRequest(updatePersonalProfileSchema, "body"),
  updatePersonalProfile,
);

// Candidate profile
router.get("/profile/candidate", getCandidateProfile);

router.patch(
  "/profile/candidate",
  validateRequest(updateCandidateProfileSchema, "body"),
  updateCandidateProfile,
);

// Avatar upload route should be added separately
// after implementing the avatar controller and upload middleware.
router.get("/profile/avatar", getAvatar);

// router.patch("/profile/avatar", uploadAvatar.single("avatar"), updateAvatar);

router.delete("/profile/avatar", removeAvatar);

export default router;
