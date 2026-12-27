import mongoose, { Schema } from "mongoose";

const sizeSchema = new Schema(
  {
    label: { type: String, required: true, trim: true },
    stock: { type: Number, required: true, default: 0, min: 0 },
    _id: false,
  },
  { _id: false }
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    slug: { type: String, unique: true, lowercase: true, trim: true, index: true },
    sku: { type: String, trim: true, default: "" },
    brand: { type: Schema.Types.ObjectId, ref: "Brand", required: true, index: true },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true, index: true },
    description: { type: String, default: "" },
    images: { type: [String], default: [] },
    price: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, min: 0, default: 0 },
    sizes: { type: [sizeSchema], default: [] },
    colors: { type: [String], default: [] },
    tags: { type: [String], default: [] },
    isActive: { type: Boolean, default: true },
    isNewArrival: { type: Boolean, default: false },
    isTrending: { type: Boolean, default: false },
    isBestseller: { type: Boolean, default: false },
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    soldCount: { type: Number, default: 0, min: 0 },
    specifications: { type: Map, of: String, default: {} },
  },
  { timestamps: true }
);

productSchema.index({ name: "text", description: "text", tags: "text" });
productSchema.index({ isActive: 1, createdAt: -1 });

productSchema.virtual("discountPercent").get(function () {
  if (!this.originalPrice || this.originalPrice <= this.price) return 0;
  return Math.round(((this.originalPrice - this.price) / this.originalPrice) * 100);
});
productSchema.virtual("totalStock").get(function () {
  return (this.sizes || []).reduce((sum, s) => sum + (s.stock || 0), 0);
});
productSchema.set("toJSON", { virtuals: true });
productSchema.set("toObject", { virtuals: true });

const slugify = (s) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

productSchema.pre("validate", function (next) {
  if (this.name && (!this.slug || this.isModified("name"))) {
    this.slug = slugify(this.name) + "-" + (this._id?.toString().slice(-6) || Date.now().toString(36));
  }
  next();
});

export const Product = mongoose.models.Product || mongoose.model("Product", productSchema);
