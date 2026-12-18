import express from "express";

import {
  getAllUsers,
  updateUserRole,
  updateManagerStatus,
} from "../controllers/userController.js";

import verifyToken from "../middlewares/verifyToken.js";
import verifyRole from "../middlewares/verifyRole.js";

const router = express.Router();

// All Users
router.get(
  "/",
  verifyToken,
  verifyRole("admin"),
  getAllUsers
);

// Update User Role
router.patch(
  "/:userId/role",
  verifyToken,
  verifyRole("admin"),
  updateUserRole
);

// Activate / Deactivate Manager
router.patch(
  "/:userId/status",
  verifyToken,
  verifyRole("admin"),
  updateManagerStatus
);

export default router;
