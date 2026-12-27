import { ApiError } from "../utils/Apierror.js";
import { Coupon } from "../model/Coupon.js";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "../constant.js";

export const shippingFor = (subtotalAfterDiscount) =>
  subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD || subtotalAfterDiscount === 0 ? 0 : SHIPPING_FEE;

export async function computeCouponDiscount(code, userId, subtotal) {
  if (!code) return { coupon: null, discount: 0 };
  const coupon = await Coupon.findOne({ code: String(code).toUpperCase().trim() });
  if (!coupon || !coupon.isActive) throw new ApiError(400, "Invalid or inactive coupon");
  if (coupon.expiresAt < new Date()) throw new ApiError(400, "Coupon has expired");
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit)
    throw new ApiError(400, "Coupon usage limit reached");
  if (coupon.usedBy.some((id) => String(id) === String(userId)))
    throw new ApiError(400, "You have already used this coupon");
  if (subtotal < coupon.minOrderAmount)
    throw new ApiError(400, `Coupon requires minimum order of ₹${coupon.minOrderAmount}`);

  let discount =
    coupon.type === "percent"
      ? Math.floor((subtotal * coupon.value) / 100)
      : Math.min(coupon.value, subtotal);
  if (coupon.type === "percent" && coupon.maxDiscount > 0)
    discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, subtotal);
  return { coupon, discount };
}

export async function redeemCoupon(coupon, userId) {
  if (!coupon) return;
  coupon.usedCount += 1;
  coupon.usedBy.push(userId);
  await coupon.save();
}
