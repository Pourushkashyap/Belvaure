import { Router } from "express";
import {
  createOrder, getMyOrders, getOrderById, cancelOrder, trackOrder,
  adminListOrders, adminUpdateOrderStatus,
} from "../controllers/order.controller.js";
import {
  createReview, updateReview, deleteReview, listReviews,
  validateCoupon, listCoupons, createCoupon, updateCoupon, deleteCoupon,
} from "../controllers/review.controller.js";
import { createPaymentOrder, verifyPayment, paymentWebhook } from "../controllers/payment.controller.js";
import { verifyJWT, requireAdmin } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  createOrderSchema, reviewSchema, couponSchema, validateCouponSchema, orderStatusSchema,
} from "../validators/commerce.validator.js";

const auth = verifyJWT;

export const orderRouter = Router();
orderRouter.post("/", auth, validate(createOrderSchema), createOrder);
orderRouter.get("/mine", auth, getMyOrders);
orderRouter.get("/admin", auth, requireAdmin, adminListOrders);
orderRouter.patch("/:id/status", auth, requireAdmin, validate(orderStatusSchema), adminUpdateOrderStatus);
orderRouter.get("/:id/track", auth, trackOrder);
orderRouter.post("/:id/cancel", auth, cancelOrder);
orderRouter.get("/:id", auth, getOrderById);

export const paymentRouter = Router();
paymentRouter.post("/create-order", auth, createPaymentOrder);
paymentRouter.post("/verify", auth, verifyPayment);
paymentRouter.post("/webhook", paymentWebhook);

export const reviewRouter = Router();
reviewRouter.get("/product/:productId", listReviews);
reviewRouter.post("/product/:productId", auth, validate(reviewSchema), createReview);
reviewRouter.put("/:id", auth, validate(reviewSchema), updateReview);
reviewRouter.delete("/:id", auth, deleteReview);

export const couponRouter = Router();
couponRouter.get("/", auth, listCoupons);
couponRouter.post("/validate", auth, validate(validateCouponSchema), validateCoupon);
couponRouter.post("/", auth, requireAdmin, validate(couponSchema), createCoupon);
couponRouter.put("/:id", auth, requireAdmin, validate(couponSchema), updateCoupon);
couponRouter.delete("/:id", auth, requireAdmin, deleteCoupon);
