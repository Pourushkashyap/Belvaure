import { Order } from "../model/Order.js";
import { Cart } from "../model/Cart.js";
import { Product } from "../model/Product.js";
import { Address } from "../model/Address.js";
import { ApiError } from "../utils/Apierror.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { asyncHandler } from "../utils/Asynchandler.js";
import { computeCouponDiscount, redeemCoupon, shippingFor } from "../services/pricing.service.js";
import { razorpayConfigured } from "../services/payment.service.js";
import { restockOrder as restock } from "../services/stock.service.js";

export const createOrder = asyncHandler(async (req, res) => {
  const { addressId, address: inlineAddress, paymentMethod, couponCode } = req.body;

  let addressDoc = null;
  if (addressId) addressDoc = await Address.findOne({ _id: addressId, user: req.user._id });
  if (!addressDoc && !inlineAddress) throw new ApiError(400, "Delivery address is required");
  if (addressId && !addressDoc) throw new ApiError(404, "Address not found");
  const address = addressDoc
    ? addressDoc.toObject()
    : inlineAddress;
  if (!address) throw new ApiError(400, "Delivery address is required");

  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart || !cart.items.length) throw new ApiError(400, "Your cart is empty");

  const items = [];
  for (const item of cart.items) {
    const product = await Product.findById(item.product).populate("brand category");
    if (!product || !product.isActive) throw new ApiError(400, "A product in your cart is no longer available");
    const size = product.sizes.find((s) => s.label === item.size) || product.sizes[0];
    if (!size || size.stock < item.quantity)
      throw new ApiError(400, `Insufficient stock for ${product.name} (${item.size || "Free Size"})`);
    items.push({
      product: product._id,
      name: product.name,
      image: product.images?.[0] || "",
      brand: product.brand?.name || "",
      category: product.category?.name || "",
      size: size.label,
      quantity: item.quantity,
      price: product.price,
      originalPrice: product.originalPrice || product.price,
    });
  }

  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const { coupon, discount } = await computeCouponDiscount(couponCode, req.user._id, subtotal);
  const shipping = shippingFor(subtotal - discount);
  const total = subtotal - discount + shipping;

  const order = await Order.create({
    user: req.user._id,
    items,
    address: {
      fullName: address.fullName, phone: address.phone, addressLine: address.addressLine,
      city: address.city, state: address.state, pincode: address.pincode,
      country: address.country || "India",
    },
    subtotal, discount, shipping, total,
    couponCode: coupon ? coupon.code : "",
    coupon: coupon?._id,
    paymentMethod,
    paymentStatus: "pending",
    status: paymentMethod === "razorpay" ? "PaymentPending" : "Placed",
    statusHistory: [{ status: paymentMethod === "razorpay" ? "PaymentPending" : "Placed", at: new Date() }],
  });

  // Reserve stock and clear the cart only after the order is persisted.
  for (const item of items) {
    const product = await Product.findById(item.product);
    const size = product.sizes.find((s) => s.label === item.size);
    if (size) size.stock -= item.quantity;
    product.soldCount += item.quantity;
    await product.save();
  }
  await redeemCoupon(coupon, req.user._id);
  cart.items = [];
  await cart.save();

  return res.status(201).json(
    new ApiResponse(
      201,
      { order, paymentConfigured: razorpayConfigured },
      paymentMethod === "razorpay" ? "Order created, awaiting payment" : "Order placed successfully"
    )
  );
});

export const getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  return res.status(200).json(new ApiResponse(200, { orders }, "Orders fetched"));
});

export const getOrderById = asyncHandler(async (req, res) => {
  const filter =
    req.user.role === "admin"
      ? { _id: req.params.id }
      : { _id: req.params.id, user: req.user._id };
  const order = await Order.findOne(filter);
  if (!order) throw new ApiError(404, "Order not found");
  return res.status(200).json(new ApiResponse(200, { order }, "Order fetched"));
});

export const cancelOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new ApiError(404, "Order not found");
  if (!["Placed", "Processing", "PaymentPending"].includes(order.status))
    throw new ApiError(400, "This order can no longer be cancelled");
  if (order.paymentStatus === "paid" && order.paymentMethod === "razorpay")
    throw new ApiError(400, "Paid online orders are refunded via support — please contact us to cancel");
  order.status = "Cancelled";
  order.statusHistory.push({ status: "Cancelled", note: req.body?.reason || "Cancelled by customer", at: new Date() });
  await order.save();
  await restock(order);
  return res.status(200).json(new ApiResponse(200, { order }, "Order cancelled"));
});

export const trackOrder = asyncHandler(async (req, res) => {
  const filter =
    req.user.role === "admin"
      ? { _id: req.params.id }
      : { _id: req.params.id, user: req.user._id };
  const order = await Order.findOne(filter).select("status statusHistory paymentStatus paymentMethod createdAt");
  if (!order) throw new ApiError(404, "Order not found");
  return res.status(200).json(new ApiResponse(200, { tracking: order }, "Order tracking fetched"));
});

// ----- Admin -----

export const adminListOrders = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
  const orders = await Order.find(filter)
    .populate("user", "username email")
    .sort({ createdAt: -1 })
    .limit(200);
  return res.status(200).json(new ApiResponse(200, { orders }, "Orders fetched"));
});

export const adminUpdateOrderStatus = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, "Order not found");
  const { status, note } = req.body;
  const wasCancelled = order.status === "Cancelled";
  if (wasCancelled && status !== "Cancelled")
    throw new ApiError(400, "A cancelled order cannot be moved to another status");
  order.status = status;
  order.statusHistory.push({ status, note: note || "", at: new Date() });
  if (status === "Cancelled" && !wasCancelled) {
    await order.save();
    await restock(order);
    return res.status(200).json(new ApiResponse(200, { order }, "Order cancelled and stock restored"));
  }
  await order.save();
  return res.status(200).json(new ApiResponse(200, { order }, "Order status updated"));
});
