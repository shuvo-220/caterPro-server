import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Package from "../models/Package.js";

// Create Booking - Customer
export const createBooking = async (req, res) => {
  try {
    const {
      packageId,
      guestCount,
      eventDate,
      eventLocation,
      specialRequirements,
    } = req.body;

    if (
      !packageId ||
      !guestCount ||
      !eventDate ||
      !eventLocation?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required booking information",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(packageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid package ID",
      });
    }

    const guests = Number(guestCount);

    if (!Number.isInteger(guests) || guests < 1) {
      return res.status(400).json({
        success: false,
        message: "Guest count must be a valid positive number",
      });
    }

    const selectedDate = new Date(eventDate);

    if (
      Number.isNaN(selectedDate.getTime()) ||
      selectedDate <= new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: "Event date must be in the future",
      });
    }

    const selectedPackage = await Package.findOne({
      _id: packageId,
      isAvailable: true,
    });

    if (!selectedPackage) {
      return res.status(404).json({
        success: false,
        message: "Package not found or unavailable",
      });
    }

    if (guests < selectedPackage.minGuests) {
      return res.status(400).json({
        success: false,
        message: `Minimum ${selectedPackage.minGuests} guests required`,
      });
    }

    if (
      selectedPackage.maxGuests &&
      guests > selectedPackage.maxGuests
    ) {
      return res.status(400).json({
        success: false,
        message: `Maximum ${selectedPackage.maxGuests} guests allowed`,
      });
    }

    const totalAmount = selectedPackage.pricePerPerson * guests;

    const booking = await Booking.create({
      customerId: req.user.id,
      customerName: req.user.name,
      customerEmail: req.user.email,
      packageId: selectedPackage._id,
      packageName: selectedPackage.name,
      pricePerPerson: selectedPackage.pricePerPerson,
      guestCount: guests,
      eventDate: selectedDate,
      eventLocation: eventLocation.trim(),
      specialRequirements: specialRequirements || "",
      totalAmount,
      managerId: selectedPackage.managerId,
      bookingStatus: "Pending",
      paymentStatus: "Unpaid",
    });

    res.status(201).json({
      success: true,
      message: "Booking request submitted successfully",
      booking,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get Bookings - Customer, Manager, Admin
export const getBookings = async (req, res) => {
  try {
    const query = {};

    if (req.user.role === "customer") {
      query.customerId = req.user.id;
    } else if (req.user.role === "manager") {
      query.managerId = req.user.id;
    }

    if (req.query.status) {
      query.bookingStatus = req.query.status;
    }

    const bookings = await Booking.find(query)
      .populate("packageId", "name image pricePerPerson")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get Single Booking
export const getBookingById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID",
      });
    }

    const booking = await Booking.findById(id).populate(
      "packageId",
      "name image pricePerPerson"
    );

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    const isCustomerOwner =
      req.user.role === "customer" &&
      booking.customerId === req.user.id;

    const isManagerOwner =
      req.user.role === "manager" &&
      booking.managerId === req.user.id;

    const isAdmin = req.user.role === "admin";

    if (!isCustomerOwner && !isManagerOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to view this booking",
      });
    }

    res.status(200).json({
      success: true,
      booking,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Cancel Booking - Customer
export const cancelBooking = async (req, res) => {
  try {
    const booking = await Booking.findOne({
      _id: req.params.id,
      customerId: req.user.id,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (booking.bookingStatus !== "Pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending bookings can be cancelled",
      });
    }

    booking.bookingStatus = "Cancelled";
    await booking.save();

    res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      booking,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Manager Accept or Reject Booking
export const respondToBooking = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["Confirmed", "Rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be Confirmed or Rejected",
      });
    }

    const booking = await Booking.findOne({
      _id: req.params.id,
      managerId: req.user.id,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (booking.bookingStatus !== "Pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending bookings can be accepted or rejected",
      });
    }

    booking.bookingStatus = status;
    await booking.save();

    res.status(200).json({
      success: true,
      message: `Booking ${status.toLowerCase()} successfully`,
      booking,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Manager Update Event Progress
export const updateBookingProgress = async (req, res) => {
  try {
    const { status } = req.body;

    const allowedTransitions = {
      Confirmed: "Preparation",
      Preparation: "In Progress",
      "In Progress": "Completed",
    };

    const booking = await Booking.findOne({
      _id: req.params.id,
      managerId: req.user.id,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    const nextStatus = allowedTransitions[booking.bookingStatus];

    if (!nextStatus || status !== nextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition. Next status should be ${nextStatus || "not available"}`,
      });
    }

    booking.bookingStatus = status;
    await booking.save();

    res.status(200).json({
      success: true,
      message: "Booking progress updated successfully",
      booking,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
