import express from "express";

import {
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from "../controllers/categoryController.js";

import verifyToken from "../middlewares/verifyToken.js";
import verifyRole from "../middlewares/verifyRole.js";

const router = express.Router();

// Public
router.get("/", getCategories);

// Admin only
router.post("/", verifyToken, verifyRole("admin"), createCategory);
router.put("/:id", verifyToken, verifyRole("admin"), updateCategory);
router.delete("/:id", verifyToken, verifyRole("admin"), deleteCategory);

export default router;