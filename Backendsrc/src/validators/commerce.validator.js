import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const addCartItemSchema = z.object({
  body: z.object({
    productId: objectId,
    size: z.string().trim().optional().default(""),
    quantity: z.coerce.number().int().min(1).max(10).optional().default(1),
  }),
});

export const updateCartItemSchema = z.object({
  body: z.object({
    quantity: z.coerce.number().int().min(0).max(10).optional(),
    size: z.string().trim().optional(),
  }),
});

export const wishlistSchema = z.object({
  body: z.object({ productId: objectId }),
});

export const addressSchema = z.object({
  body: z.object({
    fullName: z.string().trim().min(2),
    phone: z.string().trim().min(8).max(15),
    addressLine: z.string().trim().min(5),
    city: z.string().trim().min(2),
    state: z.string().trim().min(2),
    pincode: z.string().trim().regex(/^\d{6}$/, "Pincode must be 6 digits"),
    country: z.string().optional().default("India"),
    isDefault: z.coerce.boolean().optional(),
  }),
});

export const createOrderSchema = z.object({
  body: z.object({
    addressId: objectId.optional(),
    address: z
      .object({
        fullName: z.string().trim().min(2),
        phone: z.string().trim().min(8).max(15),
        addressLine: z.string().trim().min(5),
        city: z.string().trim().min(2),
        state: z.string().trim().min(2),
        pincode: z.string().trim().regex(/^\d{6}$/),
        country: z.string().optional().default("India"),
      })
      .optional(),
    paymentMethod: z.enum(["cod", "razorpay"]),
    couponCode: z.string().trim().optional().default(""),
  }),
});

export const reviewSchema = z.object({
  body: z.object({
    rating: z.coerce.number().int().min(1).max(5),
    title: z.string().trim().max(80).optional().default(""),
    comment: z.string().trim().max(600).optional().default(""),
  }),
});

export const couponSchema = z.object({
  body: z.object({
    code: z.string().trim().min(3).max(24),
    description: z.string().optional().default(""),
    type: z.enum(["percent", "flat"]),
    value: z.coerce.number().min(1),
    minOrderAmount: z.coerce.number().min(0).optional().default(0),
    maxDiscount: z.coerce.number().min(0).optional().default(0),
    expiresAt: z.coerce.date(),
    usageLimit: z.coerce.number().int().min(0).optional().default(0),
    isActive: z.coerce.boolean().optional(),
  }),
});

export const validateCouponSchema = z.object({
  body: z.object({ code: z.string().trim().min(1) }),
});

export const orderStatusSchema = z.object({
  body: z.object({
    status: z.enum(["Placed", "Processing", "Shipped", "OutForDelivery", "Delivered", "Cancelled", "Returned"]),
    note: z.string().optional().default(""),
  }),
});
