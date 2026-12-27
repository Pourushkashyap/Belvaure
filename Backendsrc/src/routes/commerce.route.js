import { Router } from "express";
import {
  getCart, addCartItem, updateCartItem, removeCartItem, clearCart, moveCartItemToWishlist,
  getWishlist, addWishlistItem, removeWishlistItem, moveWishlistToCart,
} from "../controllers/cart.controller.js";
import { listAddresses, createAddress, updateAddress, deleteAddress } from "../controllers/address.controller.js";
import { verifyJWT } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import {
  addCartItemSchema, updateCartItemSchema, wishlistSchema, addressSchema,
} from "../validators/commerce.validator.js";

const auth = verifyJWT;

export const cartRouter = Router();
cartRouter.get("/", auth, getCart);
cartRouter.post("/items", auth, validate(addCartItemSchema), addCartItem);
cartRouter.patch("/items/:itemId", auth, validate(updateCartItemSchema), updateCartItem);
cartRouter.delete("/items/:itemId", auth, removeCartItem);
cartRouter.delete("/", auth, clearCart);
cartRouter.post("/items/:itemId/move-to-wishlist", auth, moveCartItemToWishlist);

export const wishlistRouter = Router();
wishlistRouter.get("/", auth, getWishlist);
wishlistRouter.post("/items", auth, validate(wishlistSchema), addWishlistItem);
wishlistRouter.delete("/items/:productId", auth, removeWishlistItem);
wishlistRouter.post("/items/:productId/move-to-cart", auth, moveWishlistToCart);

export const addressRouter = Router();
addressRouter.get("/", auth, listAddresses);
addressRouter.post("/", auth, validate(addressSchema), createAddress);
addressRouter.put("/:id", auth, validate(addressSchema), updateAddress);
addressRouter.delete("/:id", auth, deleteAddress);
