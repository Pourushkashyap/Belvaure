import { Review } from "../model/Review.js";
import { Product } from "../model/Product.js";
import { Order } from "../model/Order.js";
import { Coupon } from "../model/Coupon.js";
import { ApiError } from "../utils/Apierror.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { asyncHandler } from "../utils/Asynchandler.js";
import { computeCouponDiscount } from "../services/pricing.service.js";

async function recomputeRating(productId) {
  const stats = await Review.aggregate([
    { $match: { product: productId } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  await Product.findByIdAndUpdate(productId, {
    ratingAverage: stats[0] ? Math.round(stats[0].avg * 10) / 10 : 0,
    ratingCount: stats[0]?.count || 0,
  });
}

export const listReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ product: req.params.productId })
    .populate("user", "username fullName")
    .sort({ createdAt: -1 });
  const avg = reviews.length
    ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
    : 0;
  return res.status(200).json(
    new ApiResponse(200, { reviews, ratingAverage: avg, ratingCount: reviews.length }, "Reviews fetched")
  );
});

async function assertPurchased(userId, productId) {
  const order = await Order.findOne({
    user: userId,
    status: "Delivered",
    "items.product": productId,
  });
  if (!order) throw new ApiError(403, "Only customers who received this product can review it");
}

export const createReview = asyncHandler(async (req, res) => {
  const productId = req.params.productId;
  const product = await Product.findById(productId);
  if (!product) throw new ApiError(404, "Product not found");
  await assertPurchased(req.user._id, productId);
  if (await Review.findOne({ product: productId, user: req.user._id }))
    throw new ApiError(409, "You have already reviewed this product");
  const review = await Review.create({ ...req.body, product: productId, user: req.user._id });
  await recomputeRating(product._id);
  return res.status(201).json(new ApiResponse(201, { review }, "Review submitted"));
});

export const updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, user: req.user._id });
  if (!review) throw new ApiError(404, "Review not found");
  Object.assign(review, req.body);
  await review.save();
  await recomputeRating(review.product);
  return res.status(200).json(new ApiResponse(200, { review }, "Review updated"));
});

export const deleteReview = asyncHandler(async (req, res) => {
  const review =
    req.user.role === "admin"
      ? await Review.findById(req.params.id)
      : await Review.findOne({ _id: req.params.id, user: req.user._id });
  if (!review) throw new ApiError(404, "Review not found");
  const productId = review.product;
  await review.deleteOne();
  await recomputeRating(productId);
  return res.status(200).json(new ApiResponse(200, {}, "Review deleted"));
});

// ----- Coupons -----

export const validateCoupon = asyncHandler(async (req, res) => {
  const cart = (await import("../model/Cart.js")).Cart;
  const userCart = await cart.findOne({ user: req.user._id });
  if (!userCart?.items?.length) throw new ApiError(400, "Your cart is empty");
  let subtotal = 0;
  for (const item of userCart.items) {
    const product = await Product.findById(item.product);
    if (product) subtotal += product.price * item.quantity;
  }
  const { coupon, discount } = await computeCouponDiscount(req.body.code, req.user._id, subtotal);
  return res.status(200).json(
    new ApiResponse(200, { code: coupon.code, discount, type: coupon.type, value: coupon.value }, "Coupon valid")
  );
});

export const listCoupons = asyncHandler(async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { isActive: true, expiresAt: { $gt: new Date() } };
  const coupons = await Coupon.find(filter).sort({ createdAt: -1 });
  return res.status(200).json(new ApiResponse(200, { coupons }, "Coupons fetched"));
});

export const createCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.create({ ...req.body, code: req.body.code.toUpperCase() });
  return res.status(201).json(new ApiResponse(201, { coupon }, "Coupon created"));
});

export const updateCoupon = asyncHandler(async (req, res) => {
  if (req.body.code) req.body.code = req.body.code.toUpperCase();
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!coupon) throw new ApiError(404, "Coupon not found");
  return res.status(200).json(new ApiResponse(200, { coupon }, "Coupon updated"));
});

export const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!coupon) throw new ApiError(404, "Coupon not found");
  return res.status(200).json(new ApiResponse(200, {}, "Coupon deactivated"));
});
