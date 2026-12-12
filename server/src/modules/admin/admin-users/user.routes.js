import { Router } from "express";
import asyncHandler from "../../../utils/asyncHandler.js";

import {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} from "./user.controller.js";

import { verifyToken } from "../../../middleware/verifyToken.js";
import { requireRole } from "../../../middleware/requireRole.js";
import { validateRequest } from "../../../middleware/validateRequest.js";

import {
  createUserSchema,
  updateUserSchema,
  userIdParamsSchema,
  getUsersQuerySchema,
} from "./user.validator.js";

const router = Router();
const handle = asyncHandler;

router.use(verifyToken, requireRole("admin"));

router.post("/", validateRequest(createUserSchema), handle(createUser));

router.get("/", validateRequest(getUsersQuerySchema, "query"), handle(getAllUsers));

router.get(
  "/:userId",
  validateRequest(userIdParamsSchema, "params"),
  handle(getUserById),
);

router.patch(
  "/:userId",
  validateRequest(userIdParamsSchema, "params"),
  validateRequest(updateUserSchema),
  handle(updateUser),
);

router.delete(
  "/:userId",
  validateRequest(userIdParamsSchema, "params"),
  handle(deleteUser),
);

export default router;
