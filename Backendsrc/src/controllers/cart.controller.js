import { Cart } from "../model/Cart.js";
import { Wishlist } from "../model/Wishlist.js";
import { Product } from "../model/Product.js";
import { ApiError } from "../utils/Apierror.js";
import { ApiResponse } from "../utils/Apiresponse.js";
import { asyncHandler } from "../utils/Asynchandler.js";

async function getOrCreateCart(userId) {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
}

function sizeEntry(product, size) {
  if (!product.sizes?.length) return { label: size || "Free Size", stock: Infinity };
  const entry = product.sizes.find((s) => s.label === size) || product.sizes[0];
  return { label: entry.label, stock: entry.stock };
}

export async function populateCart(cart) {
  await cart.populate("items.product");
  const items = cart.items
    .filter((i) => i.product)
    .map((i) => {
      const p = i.product.toObject();
      return {
        _id: i._id,
        product: p,
        size: i.size,
        quantity: i.quantity,
        priceAtAdd: i.priceAtAdd,
        available: p.isActive,
        stock: (p.sizes || []).find((s) => s.label === i.size)?.stock ?? null,
      };
    });
  const subtotal = items.reduce((s, i) => s + i.product.price * i.quantity, 0);
  const mrpTotal = items.reduce(
    (s, i) => s + (i.product.originalPrice || i.product.price) * i.quantity,
    0
  );
  return { items, subtotal, mrpTotal, itemCount: items.reduce((s, i) => s + i.quantity, 0) };
}

export const getCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const data = await populateCart(cart);
  return res.status(200).json(new ApiResponse(200, { cart: data }, "Cart fetched"));
});

export const addCartItem = asyncHandler(async (req, res) => {
  const { productId, size, quantity = 1 } = req.body;
  const product = await Product.findById(productId);
  if (!product || !product.isActive) throw new ApiError(404, "Product not found");

  const entry = sizeEntry(product, size);
  const cart = await getOrCreateCart(req.user._id);
  const existing = cart.items.find(
    (i) => String(i.product) === String(productId) && i.size === entry.label
  );
  const wanted = (existing?.quantity || 0) + quantity;
  if (wanted > entry.stock) throw new ApiError(400, `Only ${entry.stock} item(s) in stock`);

  if (existing) existing.quantity = wanted;
  else cart.items.push({ product: productId, size: entry.label, quantity, priceAtAdd: product.price });
  await cart.save();

  const data = await populateCart(await getOrCreateCart(req.user._id));
  return res.status(200).json(new ApiResponse(200, { cart: data }, "Added to cart"));
});

export const updateCartItem = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const item = cart.items.id(req.params.itemId);
  if (!item) throw new ApiError(404, "Cart item not found");
  const product = await Product.findById(item.product);
  if (!product) throw new ApiError(404, "Product not found");

  if (req.body.size !== undefined) {
    const entry = product.sizes.find((s) => s.label === req.body.size);
    if (!entry) throw new ApiError(400, "Size not available for this product");
    item.size = entry.label;
  }
  if (req.body.quantity !== undefined) {
    if (req.body.quantity === 0) {
      item.deleteOne();
      await cart.save();
      const data = await populateCart(await getOrCreateCart(req.user._id));
      return res.status(200).json(new ApiResponse(200, { cart: data }, "Cart updated"));
    }
    const entry = sizeEntry(product, item.size);
    if (req.body.quantity > entry.stock)
      throw new ApiError(400, `Only ${entry.stock} item(s) in stock`);
    item.quantity = req.body.quantity;
  }
  await cart.save();
  const data = await populateCart(await getOrCreateCart(req.user._id));
  return res.status(200).json(new ApiResponse(200, { cart: data }, "Cart updated"));
});

export const removeCartItem = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = cart.items.filter((i) => String(i._id) !== req.params.itemId);
  await cart.save();
  const data = await populateCart(await getOrCreateCart(req.user._id));
  return res.status(200).json(new ApiResponse(200, { cart: data }, "Item removed"));
});

export const clearCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = [];
  await cart.save();
  return res.status(200).json(new ApiResponse(200, { cart: { items: [], subtotal: 0, mrpTotal: 0, itemCount: 0 } }, "Cart cleared"));
});

export const moveCartItemToWishlist = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const item = cart.items.id(req.params.itemId);
  if (!item) throw new ApiError(404, "Cart item not found");
  let wishlist = await Wishlist.findOne({ user: req.user._id });
  if (!wishlist) wishlist = await Wishlist.create({ user: req.user._id, products: [] });
  if (!wishlist.products.some((p) => String(p) === String(item.product)))
    wishlist.products.push(item.product);
  await wishlist.save();
  item.deleteOne();
  await cart.save();
  const data = await populateCart(await getOrCreateCart(req.user._id));
  return res.status(200).json(new ApiResponse(200, { cart: data }, "Moved to wishlist"));
});

// ----- Wishlist -----

async function getOrCreateWishlist(userId) {
  let w = await Wishlist.findOne({ user: userId });
  if (!w) w = await Wishlist.create({ user: userId, products: [] });
  return w;
}

export const getWishlist = asyncHandler(async (req, res) => {
  const wishlist = await getOrCreateWishlist(req.user._id);
  await wishlist.populate({ path: "products", populate: [{ path: "brand" }, { path: "category" }] });
  const products = wishlist.products.filter((p) => p && p.isActive);
  return res.status(200).json(new ApiResponse(200, { products }, "Wishlist fetched"));
});

export const addWishlistItem = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.body.productId);
  if (!product || !product.isActive) throw new ApiError(404, "Product not found");
  const wishlist = await getOrCreateWishlist(req.user._id);
  if (!wishlist.products.some((p) => String(p) === String(product._id)))
    wishlist.products.push(product._id);
  await wishlist.save();
  await wishlist.populate({ path: "products", populate: [{ path: "brand" }, { path: "category" }] });
  return res.status(200).json(new ApiResponse(200, { products: wishlist.products }, "Added to wishlist"));
});

export const removeWishlistItem = asyncHandler(async (req, res) => {
  const wishlist = await getOrCreateWishlist(req.user._id);
  wishlist.products = wishlist.products.filter(
    (p) => String(p) !== String(req.params.productId)
  );
  await wishlist.save();
  await wishlist.populate({ path: "products", populate: [{ path: "brand" }, { path: "category" }] });
  return res.status(200).json(new ApiResponse(200, { products: wishlist.products }, "Removed from wishlist"));
});

export const moveWishlistToCart = asyncHandler(async (req, res) => {
  const productId = req.params.productId;
  const product = await Product.findById(productId);
  if (!product || !product.isActive) throw new ApiError(404, "Product not found");
  const entry = product.sizes?.[0] || { label: "Free Size", stock: Infinity };
  if (entry.stock <= 0) throw new ApiError(400, "Product is out of stock");

  const cart = await getOrCreateCart(req.user._id);
  const existing = cart.items.find(
    (i) => String(i.product) === String(productId) && i.size === entry.label
  );
  if (existing) existing.quantity += 1;
  else cart.items.push({ product: productId, size: entry.label, quantity: 1, priceAtAdd: product.price });
  await cart.save();

  const wishlist = await getOrCreateWishlist(req.user._id);
  wishlist.products = wishlist.products.filter((p) => String(p) !== String(productId));
  await wishlist.save();

  const data = await populateCart(await getOrCreateCart(req.user._id));
  return res.status(200).json(new ApiResponse(200, { cart: data }, "Moved to cart"));
});
