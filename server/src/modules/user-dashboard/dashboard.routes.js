import { Router } from "express";
import asyncHandler from "../../utils/asyncHandler.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import * as controller from "./dashboard.controller.js";

const router = Router();
const handle = asyncHandler;

router.get("/dashboard", verifyToken, handle(controller.getDashboard));
router.get("/history", verifyToken, handle(controller.getHistory));
router.get("/results", verifyToken, handle(controller.listResults));
router.get("/results/:id", verifyToken, handle(controller.getResultDetail));

export default router;
