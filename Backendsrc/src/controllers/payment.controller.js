import { Order } from "../model/Order.js";
import { ApiError } from "../utils/Apierror.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { asyncHandler } from "../utils/Asynchandler.js";
import {
  getRazorpay, razorpayConfigured, verifyPaymentSignature, verifyWebhookSignature,
} from "../services/payment.service.js";
import { expireOrderIfStale } from "../services/orderExpiry.service.js";

const notConfigured = () => {
  const err = new ApiError(
    503,
    "Razorpay is not configured on the server (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing). Use Cash on Delivery, or configure Razorpay test keys."
  );
  err.code = "PAYMENT_NOT_CONFIGURED";
  return err;
};

export const createPaymentOrder = asyncHandler(async (req, res) => {
  if (!razorpayConfigured) throw notConfigured();
  const order = await Order.findOne({ _id: req.body.orderId, user: req.user._id });
  if (!order) throw new ApiError(404, "Order not found");
  if (order.paymentMethod !== "razorpay") throw new ApiError(400, "Order is not an online-payment order");
  if (order.paymentStatus === "paid") throw new ApiError(400, "Order is already paid");
  if (order.status === "Cancelled") throw new ApiError(400, "Order was cancelled");
  // Release reserved stock if the payment window has passed, then refuse payment.
  if (await expireOrderIfStale(order))
    throw new ApiError(400, "This order expired because payment was not completed in time. Please add the items again and check out.");

  const razorpayOrder = await getRazorpay().orders.create({
    amount: Math.round(order.total * 100), // smallest currency unit (paise)
    currency: "INR",
    receipt: `balvaure_${String(order._id).slice(-12)}`,
    notes: { orderId: String(order._id), userId: String(req.user._id) },
  });

  order.razorpayOrderId = razorpayOrder.id;
  await order.save();

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        razorpayOrderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        orderId: String(order._id),
      },
      "Payment order created"
    )
  );
});

export const verifyPayment = asyncHandler(async (req, res) => {
  const { orderId, razorpayOrderId, razorpayPaymentId, signature } = req.body;
  const order = await Order.findOne({ _id: orderId, user: req.user._id });
  if (!order) throw new ApiError(404, "Order not found");
  if (order.razorpayOrderId && order.razorpayOrderId !== razorpayOrderId)
    throw new ApiError(400, "Payment does not belong to this order");

  const valid = verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, signature });
  if (!valid) {
    order.paymentStatus = "failed";
    await order.save();
    throw new ApiError(400, "Payment signature verification failed");
  }
  if (order.paymentStatus === "paid")
    return res.status(200).json(new ApiResponse(200, { order }, "Payment already verified"));

  order.paymentStatus = "paid";
  order.razorpayPaymentId = razorpayPaymentId;
  order.isPaidAt = new Date();
  order.status = "Processing";
  order.statusHistory.push({ status: "Processing", note: "Payment verified", at: new Date() });
  await order.save();
  return res.status(200).json(new ApiResponse(200, { order }, "Payment verified successfully"));
});

export const paymentWebhook = asyncHandler(async (req, res) => {
  const signature = req.header("x-razorpay-signature");
  if (!verifyWebhookSignature(req.rawBody, signature))
    return res.status(400).json({ success: false, message: "Invalid webhook signature" });

  const event = req.body?.event;
  const payment = req.body?.payload?.payment?.entity;
  if (payment?.order_id) {
    const order = await Order.findOne({ razorpayOrderId: payment.order_id });
    if (order && event === "payment.captured" && order.paymentStatus !== "paid") {
      order.paymentStatus = "paid";
      order.razorpayPaymentId = payment.id;
      order.isPaidAt = new Date();
      if (order.status === "PaymentPending") {
        order.status = "Processing";
        order.statusHistory.push({ status: "Processing", note: "Payment captured via webhook", at: new Date() });
      } else if (order.status === "Cancelled") {
        // Money arrived after expiry released the stock — flag for manual refund.
        order.statusHistory.push({ status: "Cancelled", note: "Payment captured after order expiry — refund required", at: new Date() });
      }
      await order.save();
    }
    if (order && event === "payment.failed") {
      order.paymentStatus = "failed";
      await order.save();
    }
    // failures keep reserved stock until the payment-expiry sweep releases it
  }
  return res.status(200).json({ success: true });
});
