import mongoose from "mongoose";
import stripe from "../config/stripe.js";
import Booking from "../models/Booking.js";
import Transaction from "../models/Transaction.js";


export const createCheckoutSession = async (req, res) => {
  try {
    const { bookingId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID",
      });
    }

    const booking = await Booking.findOne({
      _id: bookingId,
      customerId: req.user.id,
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    if (booking.bookingStatus !== "Completed") {
      return res.status(400).json({
        success: false,
        message: "Payment is allowed only after service completion",
      });
    }

    if (booking.paymentStatus === "Paid") {
      return res.status(400).json({
        success: false,
        message: "This booking has already been paid",
      });
    }

    // Reuse existing open Checkout Session
    const existingTransaction = await Transaction.findOne({
      bookingId: booking._id,
      paymentStatus: "Pending",
      stripeSessionId: { $exists: true, $ne: null },
    }).sort({ createdAt: -1 });

    if (existingTransaction) {
      try {
        const existingSession =
          await stripe.checkout.sessions.retrieve(
            existingTransaction.stripeSessionId
          );

        if (existingSession.status === "open" && existingSession.url) {
          return res.status(200).json({
            success: true,
            message: "Existing checkout session retrieved",
            checkoutUrl: existingSession.url,
            sessionId: existingSession.id,
          });
        }

        if (existingSession.payment_status === "paid") {
          return res.status(409).json({
            success: false,
            message: "Payment is being verified. Please refresh shortly.",
          });
        }

        existingTransaction.paymentStatus = "Failed";
        await existingTransaction.save();
      } catch (error) {
        console.error("Existing Session Error:", error.message);
      }
    }

    const amountInPaisa = Math.round(booking.totalAmount * 100);

    if (!Number.isSafeInteger(amountInPaisa) || amountInPaisa < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment amount",
      });
    }

    const currency = (
      process.env.STRIPE_CURRENCY || "bdt"
    ).toLowerCase();

    const session = await stripe.checkout.sessions.create({
      mode: "payment",

      line_items: [
        {
          price_data: {
            currency,
            product_data: {
              name: booking.packageName,
              description: `CaterPro booking - ${booking.guestCount} guests`,
            },
            unit_amount: amountInPaisa,
          },
          quantity: 1,
        },
      ],

      customer_email: booking.customerEmail,
      client_reference_id: booking._id.toString(),

      metadata: {
        bookingId: booking._id.toString(),
        customerId: booking.customerId,
      },

      success_url: `${process.env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/payment/cancel`,
    });

    await Transaction.create({
      bookingId: booking._id,
      customerId: booking.customerId,
      stripeSessionId: session.id,
      amount: booking.totalAmount,
      currency,
      paymentStatus: "Pending",
      paymentMethod: "Stripe",
    });

    return res.status(201).json({
      success: true,
      message: "Checkout session created successfully",
      checkoutUrl: session.url,
      sessionId: session.id,
    });
  } catch (error) {
    console.error("Stripe Checkout Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create payment session",
    });
  }
};


// ========================================
// Stripe Webhook
// ========================================
export const stripeWebhook = async (req, res) => {
  const signature = req.headers["stripe-signature"];

  let event;

  // Verify Stripe signature
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error("Webhook Signature Error:", error.message);

    return res.status(400).send(
      `Webhook Error: ${error.message}`
    );
  }

  console.log("Stripe Webhook Received:", event.type);

  try {
    // ========================================
    // Successful Payment
    // ========================================
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;

      console.log("Checkout Session:", {
        sessionId: session.id,
        paymentStatus: session.payment_status,
        amountTotal: session.amount_total,
        currency: session.currency,
        metadata: session.metadata,
      });

      if (session.payment_status !== "paid") {
        return res.status(200).json({
          received: true,
          message: "Payment is not completed yet",
        });
      }

      const bookingId = session.metadata?.bookingId;
      const customerId = session.metadata?.customerId;

      if (
        !bookingId ||
        !customerId ||
        !mongoose.Types.ObjectId.isValid(bookingId)
      ) {
        console.error("Invalid payment metadata");

        return res.status(400).json({
          received: false,
          message: "Invalid payment metadata",
        });
      }

      // Find transaction
      const transaction = await Transaction.findOne({
        stripeSessionId: session.id,
        bookingId: new mongoose.Types.ObjectId(bookingId),
        customerId: customerId,
      });

      console.log("Transaction Debug:", {
        sessionId: session.id,
        bookingId,
        customerId,
        transactionFound: !!transaction,
        transactionStatus: transaction?.paymentStatus,
      });

      if (!transaction) {
        return res.status(404).json({
          received: false,
          message: "Transaction not found",
        });
      }

      // Idempotency
      if (transaction.paymentStatus === "Paid") {
        return res.status(200).json({
          received: true,
          message: "Payment already processed",
        });
      }

      const booking = await Booking.findById(bookingId);

      if (!booking) {
        return res.status(404).json({
          received: false,
          message: "Booking not found",
        });
      }

      const expectedAmount = Math.round(
        booking.totalAmount * 100
      );

      const actualAmount = session.amount_total;
      const expectedCurrency = transaction.currency.toLowerCase();

      console.log("Payment Verification:", {
        expectedAmount,
        actualAmount,
        expectedCurrency,
        actualCurrency: session.currency,
        bookingCustomerId: booking.customerId,
        stripeCustomerId: customerId,
        bookingStatus: booking.bookingStatus,
        paymentStatus: booking.paymentStatus,
      });

      // Verify all payment details
      if (
        actualAmount !== expectedAmount ||
        session.currency?.toLowerCase() !== expectedCurrency ||
        booking.customerId.toString() !== customerId.toString() ||
        booking.bookingStatus !== "Completed"
      ) {
        console.error("Payment verification failed");

        return res.status(400).json({
          received: false,
          message: "Payment verification failed",
        });
      }

      // Update payment records
      const paidAt = new Date();

      transaction.paymentStatus = "Paid";

      transaction.transactionId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id || session.id;

      transaction.paidAt = paidAt;

      booking.paymentStatus = "Paid";
      booking.paidAt = paidAt;

      await transaction.save();
      await booking.save();

      console.log("Payment Successfully Updated:", {
        bookingId: booking._id.toString(),
        transactionId: transaction._id.toString(),
        paymentStatus: "Paid",
      });

      return res.status(200).json({
        received: true,
        message: "Payment successfully verified and updated",
      });
    }

    // ========================================
    // Expired Checkout Session
    // ========================================
    if (event.type === "checkout.session.expired") {
      const session = event.data.object;

      await Transaction.updateOne(
        {
          stripeSessionId: session.id,
          paymentStatus: "Pending",
        },
        {
          $set: {
            paymentStatus: "Failed",
          },
        }
      );

      console.log("Checkout Session Expired:", session.id);
    }

    return res.status(200).json({
      received: true,
    });
  } catch (error) {
    console.error("Webhook Processing Error:", error);

    return res.status(500).json({
      received: false,
      message: "Webhook processing failed",
    });
  }
};


// ========================================
// Get Payment History
// ========================================
export const getPaymentHistory = async (req, res) => {
  try {
    let query = {};

    if (req.user.role === "customer") {
      query.customerId = req.user.id;
    } else if (req.user.role === "manager") {
      const managedBookings = await Booking.find({
        managerId: req.user.id,
      }).select("_id");

      query.bookingId = {
        $in: managedBookings.map((booking) => booking._id),
      };
    }

    const transactions = await Transaction.find(query)
      .populate({
        path: "bookingId",
        select: "packageName guestCount eventDate bookingStatus",
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: transactions.length,
      transactions,
    });
  } catch (error) {
    console.error("Payment History Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
