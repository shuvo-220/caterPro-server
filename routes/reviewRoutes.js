import express from "express";
import verifyToken from "../middlewares/verifyToken.js";
import verifyRole from "../middlewares/verifyRole.js";

import {
  createReview,
  getReviews,
  getMyReviews,
} from "../controllers/reviewController.js";

const router = express.Router();

// Get all reviews - Public
router.get("/", getReviews);

// Get logged-in customer's reviews
router.get("/my-reviews", verifyToken, verifyRole("customer"), getMyReviews);

// Create review - Customer only
router.post("/", verifyToken, verifyRole("customer"), createReview);

export default router;
