import express from "express";

import {
  getPackages,
  getMyPackages,
  getPackageById,
  createPackage,
  updatePackage,
  deletePackage,
} from "../controllers/packageController.js";

import verifyToken from "../middlewares/verifyToken.js";
import verifyRole from "../middlewares/verifyRole.js";

const router = express.Router();

// Public Routes
router.get("/", getPackages);

// Manager's Own Packages
router.get(
  "/my-packages",
  verifyToken,
  verifyRole("manager"),
  getMyPackages
);

// Single Package
router.get("/:id", getPackageById);

// Manager and Admin Routes
router.post(
  "/",
  verifyToken,
  verifyRole("manager", "admin"),
  createPackage
);

router.put(
  "/:id",
  verifyToken,
  verifyRole("manager", "admin"),
  updatePackage
);

router.delete(
  "/:id",
  verifyToken,
  verifyRole("manager", "admin"),
  deletePackage
);

export default router;
