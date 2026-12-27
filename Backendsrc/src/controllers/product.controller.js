import mongoose from "mongoose";
import { Product } from "../model/Product.js";
import { Category } from "../model/Category.js";
import { Brand } from "../model/Brand.js";
import { ApiError } from "../utils/Apierror.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { asyncHandler } from "../utils/Asynchandler.js";
import { uploadBuffer, deleteByUrl, cloudinaryConfigured } from "../services/media.service.js";

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const slugify = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function resolveSlug(model, slug) {
  if (!slug) return null;
  const doc = await model.findOne({ slug });
  return doc?._id || null;
}

const parseSizes = (raw) => {
  if (!raw) return undefined;
  if (Array.isArray(raw)) return raw;
  try { return JSON.parse(raw); } catch { return undefined; }
};

const SORTS = {
  newest: { createdAt: -1 },
  "price-asc": { price: 1 },
  "price-desc": { price: -1 },
  rating: { ratingAverage: -1, ratingCount: -1 },
  popularity: { soldCount: -1 },
  name: { name: 1 },
};

export const listProducts = asyncHandler(async (req, res) => {
  const q = req.query;
  const page = Math.max(1, parseInt(q.page || "1", 10));
  const limit = Math.min(48, Math.max(1, parseInt(q.limit || "12", 10)));
  const filter = { isActive: true };

  const categoryId = await resolveSlug(Category, q.category);
  if (q.category) {
    if (!categoryId) filter.category = new mongoose.Types.ObjectId("000000000000000000000000");
    else filter.category = categoryId;
  }
  const brandId = await resolveSlug(Brand, q.brand);
  if (q.brand) {
    if (!brandId) filter.brand = new mongoose.Types.ObjectId("000000000000000000000000");
    else filter.brand = brandId;
  }
  if (q.minPrice || q.maxPrice) {
    filter.price = {};
    if (q.minPrice) filter.price.$gte = Number(q.minPrice);
    if (q.maxPrice) filter.price.$lte = Number(q.maxPrice);
  }
  // Accept single or comma-separated values (multi-select filters).
  const csv = (v) => String(v).split(",").map((s) => s.trim()).filter(Boolean);
  if (q.size) {
    const sizes = csv(q.size);
    filter["sizes.label"] = sizes.length > 1 ? { $in: sizes } : sizes[0];
  }
  if (q.color) {
    const colors = csv(q.color);
    filter.colors = colors.length > 1 ? { $in: colors } : colors[0];
  }
  if (q.flag && ["isNewArrival", "isTrending", "isBestseller"].includes(q.flag)) filter[q.flag] = true;

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), "i");
    const [brands, categories] = await Promise.all([
      Brand.find({ name: rx }).select("_id"),
      Category.find({ name: rx }).select("_id"),
    ]);
    filter.$or = [
      { name: rx },
      { tags: rx },
      { brand: { $in: brands.map((b) => b._id) } },
      { category: { $in: categories.map((c) => c._id) } },
    ];
  }

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate("brand", "name slug")
      .populate("category", "name slug")
      .sort(SORTS[q.sort] || SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      { products, page, limit, total, totalPages: Math.ceil(total / limit) },
      "Products fetched"
    )
  );
});

export const getProduct = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const query = mongoose.isValidObjectId(id) ? { _id: id } : { slug: id };
  const product = await Product.findOne(query)
    .populate("brand", "name slug")
    .populate("category", "name slug");
  if (!product || (!product.isActive && req.user?.role !== "admin"))
    throw new ApiError(404, "Product not found");
  return res.status(200).json(new ApiResponse(200, { product }, "Product fetched"));
});

export const relatedProducts = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, "Product not found");
  const related = await Product.find({
    _id: { $ne: product._id },
    isActive: true,
    $or: [{ category: product.category }, { brand: product.brand }],
  })
    .populate("brand", "name slug")
    .populate("category", "name slug")
    .sort({ soldCount: -1, ratingAverage: -1 })
    .limit(8);
  return res.status(200).json(new ApiResponse(200, { products: related }, "Related products"));
});

export const searchSuggestions = asyncHandler(async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (q.length < 2) return res.status(200).json(new ApiResponse(200, { suggestions: [] }, "Suggestions"));
  const rx = new RegExp(escapeRegex(q), "i");
  const [products, brands, categories] = await Promise.all([
    Product.find({ isActive: true, name: rx }).select("name slug").limit(6),
    Brand.find({ name: rx, isActive: true }).select("name slug").limit(3),
    Category.find({ name: rx, isActive: true }).select("name slug").limit(3),
  ]);
  const suggestions = [
    ...products.map((p) => ({ type: "product", label: p.name, slug: p.slug })),
    ...brands.map((b) => ({ type: "brand", label: b.name, slug: b.slug })),
    ...categories.map((c) => ({ type: "category", label: c.name, slug: c.slug })),
  ];
  return res.status(200).json(new ApiResponse(200, { suggestions }, "Suggestions"));
});

export const createProduct = asyncHandler(async (req, res) => {
  const body = { ...req.body };
  if (!body.sizes?.length) body.sizes = [{ label: "Free Size", stock: 0 }];
  const product = await Product.create(body);
  const populated = await Product.findById(product._id)
    .populate("brand", "name slug")
    .populate("category", "name slug");
  return res.status(201).json(new ApiResponse(201, { product: populated }, "Product created"));
});

export const updateProduct = asyncHandler(async (req, res) => {
  if (req.body.name) req.body.slug = slugify(req.body.name);
  const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  })
    .populate("brand", "name slug")
    .populate("category", "name slug");
  if (!product) throw new ApiError(404, "Product not found");
  return res.status(200).json(new ApiResponse(200, { product }, "Product updated"));
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  );
  if (!product) throw new ApiError(404, "Product not found");
  return res.status(200).json(new ApiResponse(200, {}, "Product deactivated"));
});

export const uploadProductImages = asyncHandler(async (req, res) => {
  if (!cloudinaryConfigured) {
    const err = new ApiError(503, "Cloud image storage is not configured. Add image URLs instead.");
    err.code = "IMAGE_STORAGE_NOT_CONFIGURED";
    throw err;
  }
  const files = req.files || [];
  if (!files.length) throw new ApiError(400, "No images provided");
  const uploaded = await Promise.all(files.map((f) => uploadBuffer(f.buffer)));
  return res.status(201).json(
    new ApiResponse(201, { urls: uploaded.map((u) => u.secure_url) }, "Images uploaded")
  );
});

export const deleteProductImage = asyncHandler(async (req, res) => {
  await deleteByUrl(req.body.url);
  return res.status(200).json(new ApiResponse(200, {}, "Image deleted"));
});

// ----- Categories & brands -----

const crudHooks = (Model, label) => ({
  list: asyncHandler(async (req, res) => {
    const filter = req.user?.role === "admin" ? {} : { isActive: true };
    const items = await Model.find(filter).sort({ name: 1 });
    return res.status(200).json(new ApiResponse(200, { items }, `${label} fetched`));
  }),
  create: asyncHandler(async (req, res) => {
    const item = await Model.create({ ...req.body, slug: slugify(req.body.name) });
    return res.status(201).json(new ApiResponse(201, { item }, `${label} created`));
  }),
  update: asyncHandler(async (req, res) => {
    if (req.body.name) req.body.slug = slugify(req.body.name);
    const item = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!item) throw new ApiError(404, `${label} not found`);
    return res.status(200).json(new ApiResponse(200, { item }, `${label} updated`));
  }),
  remove: asyncHandler(async (req, res) => {
    const item = await Model.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!item) throw new ApiError(404, `${label} not found`);
    return res.status(200).json(new ApiResponse(200, {}, `${label} deactivated`));
  }),
});

export const categoryHandlers = crudHooks(Category, "Category");
export const brandHandlers = crudHooks(Brand, "Brand");
export { parseSizes };
