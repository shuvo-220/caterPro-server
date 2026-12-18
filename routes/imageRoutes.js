import express from "express";

import verifyToken from "../middlewares/verifyToken.js";
import verifyRole from "../middlewares/verifyRole.js";

import { uploadImage } from "../controllers/imageController.js";

const router = express.Router();

// Upload Image - Manager and Admin
router.post(
  "/upload",
  verifyToken,
  verifyRole("manager", "admin"),
  uploadImage
);

export default router;
