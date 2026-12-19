import express from "express";

import {
  getAllUsers,
  updateUserRole,
  updateManagerStatus,
  updateOwnProfile,
} from "../controllers/userController.js";

import verifyToken from "../middlewares/verifyToken.js";
import verifyRole from "../middlewares/verifyRole.js";

const router = express.Router();

// Update Own Profile
router.patch(
  "/profile",
  verifyToken,
  updateOwnProfile
);

// All Users (Admin Only)
router.get(
  "/",
  verifyToken,
  verifyRole("admin"),
  getAllUsers
);

// Update User Role (Admin Only)
router.patch(
  "/:userId/role",
  verifyToken,
  verifyRole("admin"),
  updateUserRole
);

// Activate / Deactivate Manager (Admin Only)
router.patch(
  "/:userId/status",
  verifyToken,
  verifyRole("admin"),
  updateManagerStatus
);

export default router;