import { Router } from "express";

import {
  createUser,
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
} from "../../controllers/admin/user.controller.js";

import { verifyToken } from "../../middleware/auth.js";
import { authorizeAdmin } from "../../middleware/authorizeAdmin.js";
import { validateRequest } from "../../middleware/validateRequest.js";

import {
  createUserSchema,
  updateUserSchema,
  userIdParamsSchema,
  getUsersQuerySchema,
} from "../../validators/admin/user.validator.js";

const router = Router();

router.use(verifyToken, authorizeAdmin);

router.post("/", validateRequest(createUserSchema), createUser);

router.get("/", validateRequest(getUsersQuerySchema, "query"), getAllUsers);

router.get(
  "/:userId",
  validateRequest(userIdParamsSchema, "params"),
  getUserById,
);

router.patch(
  "/:userId",
  validateRequest(userIdParamsSchema, "params"),
  validateRequest(updateUserSchema),
  updateUser,
);

router.delete(
  "/:userId",
  validateRequest(userIdParamsSchema, "params"),
  deleteUser,
);

export default router;
