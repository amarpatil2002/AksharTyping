import { Router } from "express";

import {
  requestOtp,
  verifyOtp,
  logout,
  resetPassword,
  changePassword,
  refreshToken,
  login,
  register,
  getCurrentUser,
} from "./auth.controller.js";

import {
  verifyOtpSchema,
  resetPasswordSchema,
  changePasswordSchema,
  registerSchema,
  loginSchema,
  requestOtpSchema,
} from "./auth.validation.js";

import { validateRequest } from "../../middleware/validateRequest.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import { authLimiter } from "../../middleware/rateLimiters.js";

const router = Router();

// OTP registration and login
router.post(
  "/request-otp",
  authLimiter,
  validateRequest(requestOtpSchema),
  requestOtp,
);

router.post(
  "/verify-otp",
  authLimiter,
  validateRequest(verifyOtpSchema),
  verifyOtp,
);

router.post(
  "/register",
  authLimiter,
  validateRequest(registerSchema),
  register,
);

router.post("/login", authLimiter, validateRequest(loginSchema), login);

router.post("/refresh", authLimiter, refreshToken);

// Logout
router.post("/logout", logout);

router.post(
  "/reset-password",
  authLimiter,
  validateRequest(resetPasswordSchema),
  resetPassword,
);

// Change password for an authenticated user
router.post(
  "/password/change",
  verifyToken,
  authLimiter,
  validateRequest(changePasswordSchema),
  changePassword,
);

//test route to check if the user is authenticated
router.get("/me", verifyToken, getCurrentUser);

// Google OAuth routes can be added here later.

export default router;
