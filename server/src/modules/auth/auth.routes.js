import { Router } from "express";
import asyncHandler from "../../utils/asyncHandler.js";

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
const handle = asyncHandler;

// OTP registration and login
router.post(
  "/request-otp",
  authLimiter,
  validateRequest(requestOtpSchema),
  handle(requestOtp),
);

router.post(
  "/verify-otp",
  authLimiter,
  validateRequest(verifyOtpSchema),
  handle(verifyOtp),
);

router.post(
  "/register",
  authLimiter,
  validateRequest(registerSchema),
  handle(register),
);

router.post("/login", authLimiter, validateRequest(loginSchema), handle(login));

router.post("/refresh", authLimiter, handle(refreshToken));

// Logout
router.post("/logout", handle(logout));

router.post(
  "/reset-password",
  authLimiter,
  validateRequest(resetPasswordSchema),
  handle(resetPassword),
);

// Change password for an authenticated user
router.post(
  "/password/change",
  verifyToken,
  authLimiter,
  validateRequest(changePasswordSchema),
  handle(changePassword),
);

//test route to check if the user is authenticated
router.get("/me", verifyToken, handle(getCurrentUser));

// Google OAuth routes can be added here later.

export default router;
