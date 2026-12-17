import { Router } from "express";
import asyncHandler from "../../utils/asyncHandler.js";
import { verifyToken } from "../../middleware/verifyToken.js";
import * as controller from "./dashboard.controller.js";

const router = Router();
const handle = asyncHandler;

router.use(verifyToken);

router.get("/dashboard", handle(controller.getDashboard));
router.get("/history", handle(controller.getHistory));
router.get("/results", handle(controller.listResults));
router.get("/results/:id", handle(controller.getResultDetail));

export default router;
