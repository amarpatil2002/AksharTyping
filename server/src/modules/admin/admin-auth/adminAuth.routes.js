import { Router } from "express";
import asyncHandler from "../../../utils/asyncHandler.js";
import {
  loginAdmin,
  getAdminSession,
  logoutAdmin,
} from "./adminAuth.controller.js";
import { requireAdminSession } from "../../../middleware/requireAdminSession.js";

const router = Router();
const handle = asyncHandler;

router.post("/login", handle(loginAdmin));
router.get("/me", requireAdminSession, handle(getAdminSession));
router.post("/logout", requireAdminSession, handle(logoutAdmin));

export default router;
