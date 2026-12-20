
import express from "express";

import {
  getPackages,
  getAdminPackages,
  getMyPackages,
  getPackageById,
  createPackage,
  updatePackage,
  deletePackage,
} from "../controllers/packageController.js";

import verifyToken from "../middlewares/verifyToken.js";
import verifyRole from "../middlewares/verifyRole.js";

const router = express.Router();

// Public: Get Available Packages
router.get("/", getPackages);

// Admin: Get All Packages (Available + Unavailable)
router.get(
  "/admin/all",
  verifyToken,
  verifyRole("admin"),
  getAdminPackages
);

// Manager: Get Own Packages
router.get(
  "/my-packages",
  verifyToken,
  verifyRole("manager"),
  getMyPackages
);

// Public: Get Single Package
router.get("/:id", getPackageById);

// Manager and Admin: Create Package
router.post(
  "/",
  verifyToken,
  verifyRole("manager", "admin"),
  createPackage
);

// Manager and Admin: Update Package
router.put(
  "/:id",
  verifyToken,
  verifyRole("manager", "admin"),
  updatePackage
);

// Manager and Admin: Delete Package
router.delete(
  "/:id",
  verifyToken,
  verifyRole("manager", "admin"),
  deletePackage
);

export default router;
