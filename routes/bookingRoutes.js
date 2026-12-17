import express from "express";

import {
  createBooking,
  getBookings,
  getBookingById,
  cancelBooking,
  respondToBooking,
  updateBookingProgress,
} from "../controllers/bookingController.js";

import verifyToken from "../middlewares/verifyToken.js";
import verifyRole from "../middlewares/verifyRole.js";

const router = express.Router();

// Customer creates booking
router.post(
  "/",
  verifyToken,
  verifyRole("customer"),
  createBooking
);

// Get bookings according to user role
router.get(
  "/",
  verifyToken,
  verifyRole("customer", "manager", "admin"),
  getBookings
);

// Get single booking
router.get(
  "/:id",
  verifyToken,
  verifyRole("customer", "manager", "admin"),
  getBookingById
);

// Customer cancels pending booking
router.patch(
  "/:id/cancel",
  verifyToken,
  verifyRole("customer"),
  cancelBooking
);

// Manager accepts or rejects booking
router.patch(
  "/:id/respond",
  verifyToken,
  verifyRole("manager"),
  respondToBooking
);

// Manager updates event progress
router.patch(
  "/:id/progress",
  verifyToken,
  verifyRole("manager"),
  updateBookingProgress
);

export default router;
