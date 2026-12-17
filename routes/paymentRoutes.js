import express from "express";

import {
  createCheckoutSession,
  getPaymentHistory,
} from "../controllers/paymentController.js";

import verifyToken from "../middlewares/verifyToken.js";
import verifyRole from "../middlewares/verifyRole.js";

const router = express.Router();

// Create Stripe Checkout Session
router.post(
  "/create-checkout-session",
  verifyToken,
  verifyRole("customer"),
  createCheckoutSession
);

// Get Payment History
router.get(
  "/history",
  verifyToken,
  verifyRole("customer", "manager", "admin"),
  getPaymentHistory
);

export default router;
