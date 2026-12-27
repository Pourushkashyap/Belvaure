export const formatINR = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

export const discountPercent = (product) => {
  if (!product?.originalPrice || product.originalPrice <= product.price) return 0;
  return Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100);
};

export const productPath = (product) => `/product/${product?._id || product?.slug || ""}`;

export const sizeStock = (product, size) => {
  const entry = (product?.sizes || []).find((s) => s.label === size);
  return entry ? entry.stock : product?.sizes?.[0]?.stock ?? 0;
};

export const totalStock = (product) =>
  (product?.sizes || []).reduce((sum, s) => sum + (s.stock || 0), 0);
