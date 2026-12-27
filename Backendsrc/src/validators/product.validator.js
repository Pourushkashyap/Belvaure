import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const productSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(160),
    sku: z.string().trim().optional().default(""),
    brand: objectId,
    category: objectId,
    description: z.string().optional().default(""),
    images: z.array(z.string().url()).max(6).optional().default([]),
    price: z.coerce.number().min(0),
    originalPrice: z.coerce.number().min(0).optional().default(0),
    sizes: z
      .array(z.object({ label: z.string().trim().min(1), stock: z.coerce.number().int().min(0) }))
      .min(1)
      .optional()
      .default([{ label: "Free Size", stock: 0 }]),
    colors: z.array(z.string()).optional().default([]),
    tags: z.array(z.string()).optional().default([]),
    isActive: z.coerce.boolean().optional(),
    isNewArrival: z.coerce.boolean().optional(),
    isTrending: z.coerce.boolean().optional(),
    isBestseller: z.coerce.boolean().optional(),
    specifications: z.record(z.string()).optional().default({}),
  }),
});

export const categorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(60),
    description: z.string().optional().default(""),
    image: z.string().optional().default(""),
    isActive: z.coerce.boolean().optional(),
  }),
});

export const brandSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(60),
    image: z.string().optional().default(""),
    isActive: z.coerce.boolean().optional(),
  }),
});
