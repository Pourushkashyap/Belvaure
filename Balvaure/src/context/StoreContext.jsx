import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from "react";
import { api } from "../lib/api.js";

const AuthContext = createContext(null);
const ShopContext = createContext(null);
const ToastContext = createContext(null);

export const useAuth = () => useContext(AuthContext);
export const useShop = () => useContext(ShopContext);
export const useToast = () => useContext(ToastContext);

const CART_KEY = "balvaure_guest_cart_v2";
const WISH_KEY = "balvaure_guest_wishlist_v2";

const readLocal = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  const value = useMemo(() => ({ push, success: (m) => push(m, "success"), error: (m) => push(m, "error") }), [push]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-4 left-1/2 z-[100] flex w-full max-w-sm -translate-x-1/2 flex-col gap-2 px-4" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast-in rounded-xl px-4 py-3 text-center text-sm font-medium shadow-soft ${
              t.type === "error" ? "bg-red-50 text-red-700 border border-red-200" : "bg-ink text-white"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get("/users/me");
        setUser(res.data.data.user);
      } catch {
        setUser(null);
      } finally {
        setAuthLoading(false);
      }
    })();
  }, []);

  const login = useCallback(async (email, password) => {
    const res = await api.post("/users/login", { email, password });
    setUser(res.data.data.user);
    return res.data.data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await api.post("/users/register", payload);
    setUser(res.data.data.user);
    return res.data.data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/users/logout");
    } catch {
      /* session already gone */
    }
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, authLoading, login, register, logout, setUser }),
    [user, authLoading, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

const normalizeCart = (serverCart) =>
  (serverCart?.items || []).map((i) => ({
    id: i._id,
    product: i.product,
    size: i.size,
    quantity: i.quantity,
    priceAtAdd: i.priceAtAdd,
  }));

function ShopProvider({ children }) {
  const { user, authLoading } = useAuth();
  const toast = useToast();
  const [cartItems, setCartItems] = useState([]);
  const [wishlist, setWishlist] = useState([]);
  const [shopLoading, setShopLoading] = useState(true);
  const syncedFor = useRef(null);

  useEffect(() => {
    if (authLoading) return;
    const userId = user?._id ? String(user._id) : null;
    (async () => {
      setShopLoading(true);
      if (!user) {
        syncedFor.current = null;
        setCartItems(readLocal(CART_KEY, []));
        setWishlist(readLocal(WISH_KEY, []));
        setShopLoading(false);
        return;
      }
      // Merge any guest cart/wishlist into the account (first sync only —
      // the guest keys are removed afterwards, so re-runs are no-ops here),
      // then load server state. This intentionally re-runs on every new user
      // object (e.g. StrictMode's double session probe in dev, profile edits):
      // results are always applied, never discarded by a cancellation guard.
      if (syncedFor.current !== userId) {
        syncedFor.current = userId;
        const guestCart = readLocal(CART_KEY, []);
        const guestWish = readLocal(WISH_KEY, []);
        for (const item of guestCart) {
          await api.post("/cart/items", {
            productId: item.product._id, size: item.size, quantity: item.quantity,
          }).catch(() => {});
        }
        for (const p of guestWish) {
          await api.post("/wishlist/items", { productId: p._id }).catch(() => {});
        }
        localStorage.removeItem(CART_KEY);
        localStorage.removeItem(WISH_KEY);
      }
      try {
        const [cartRes, wishRes] = await Promise.all([api.get("/cart"), api.get("/wishlist")]);
        setCartItems(normalizeCart(cartRes.data.data.cart));
        setWishlist(wishRes.data.data.products || []);
      } catch {
        setCartItems([]);
        setWishlist([]);
      }
      setShopLoading(false);
    })();
  }, [user, authLoading]);

  useEffect(() => {
    if (!user && !authLoading) localStorage.setItem(CART_KEY, JSON.stringify(cartItems));
  }, [cartItems, user, authLoading]);
  useEffect(() => {
    if (!user && !authLoading) localStorage.setItem(WISH_KEY, JSON.stringify(wishlist));
  }, [wishlist, user, authLoading]);

  const addToCart = useCallback(async (product, size, quantity = 1) => {
    const chosenSize = size || product.sizes?.[0]?.label || "Free Size";
    if (user) {
      const res = await api.post("/cart/items", { productId: product._id, size: chosenSize, quantity });
      setCartItems(normalizeCart(res.data.data.cart));
    } else {
      setCartItems((prev) => {
        const idx = prev.findIndex((i) => i.product._id === product._id && i.size === chosenSize);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
          return next;
        }
        return [...prev, { id: `${product._id}__${chosenSize}`, product, size: chosenSize, quantity, priceAtAdd: product.price }];
      });
    }
    toast.success("Added to bag");
  }, [user, toast]);

  const updateCartItem = useCallback(async (item, changes) => {
    if (user) {
      const res = await api.patch(`/cart/items/${item.id}`, changes);
      setCartItems(normalizeCart(res.data.data.cart));
    } else {
      setCartItems((prev) =>
        prev
          .map((i) => (i.id === item.id ? { ...i, size: changes.size ?? i.size, quantity: changes.quantity ?? i.quantity } : i))
          .filter((i) => i.quantity > 0)
      );
    }
  }, [user]);

  const removeCartItem = useCallback(async (item) => {
    if (user) {
      const res = await api.delete(`/cart/items/${item.id}`);
      setCartItems(normalizeCart(res.data.data.cart));
    } else {
      setCartItems((prev) => prev.filter((i) => i.id !== item.id));
    }
    toast.success("Removed from bag");
  }, [user, toast]);

  const clearCart = useCallback(async () => {
    if (user) {
      await api.delete("/cart").catch(() => {});
      setCartItems([]);
    } else setCartItems([]);
  }, [user]);

  const toggleWishlist = useCallback(async (product) => {
    const exists = wishlist.some((p) => p._id === product._id);
    if (user) {
      if (exists) {
        const res = await api.delete(`/wishlist/items/${product._id}`);
        setWishlist(res.data.data.products || []);
      } else {
        const res = await api.post("/wishlist/items", { productId: product._id });
        setWishlist(res.data.data.products || []);
      }
    } else {
      setWishlist((prev) => (exists ? prev.filter((p) => p._id !== product._id) : [...prev, product]));
    }
    toast.success(exists ? "Removed from wishlist" : "Saved to wishlist");
  }, [user, wishlist, toast]);

  const moveCartItemToWishlist = useCallback(async (item) => {
    if (user) {
      const res = await api.post(`/cart/items/${item.id}/move-to-wishlist`);
      setCartItems(normalizeCart(res.data.data.cart));
      const wishRes = await api.get("/wishlist");
      setWishlist(wishRes.data.data.products || []);
    } else {
      setCartItems((prev) => prev.filter((i) => i.id !== item.id));
      setWishlist((prev) =>
        prev.some((p) => p._id === item.product._id) ? prev : [...prev, item.product]
      );
    }
    toast.success("Moved to wishlist");
  }, [user, toast]);

  const moveWishlistToCart = useCallback(async (product) => {
    if (user) {
      const res = await api.post(`/wishlist/items/${product._id}/move-to-cart`);
      setCartItems(normalizeCart(res.data.data.cart));
      setWishlist((prev) => prev.filter((p) => p._id !== product._id));
    } else {
      setWishlist((prev) => prev.filter((p) => p._id !== product._id));
      await addToCart(product, product.sizes?.[0]?.label, 1);
    }
  }, [user, addToCart]);

  const isWishlisted = useCallback(
    (productId) => wishlist.some((p) => p._id === productId),
    [wishlist]
  );

  const cartCount = cartItems.reduce((s, i) => s + i.quantity, 0);
  const subtotal = cartItems.reduce((s, i) => s + (i.product.price || 0) * i.quantity, 0);
  const mrpTotal = cartItems.reduce(
    (s, i) => s + (i.product.originalPrice || i.product.price || 0) * i.quantity, 0
  );

  const value = useMemo(
    () => ({
      cartItems, wishlist, shopLoading, cartCount, subtotal, mrpTotal,
      addToCart, updateCartItem, removeCartItem, clearCart,
      toggleWishlist, isWishlisted, moveCartItemToWishlist, moveWishlistToCart,
    }),
    [cartItems, wishlist, shopLoading, cartCount, subtotal, mrpTotal,
      addToCart, updateCartItem, removeCartItem, clearCart, toggleWishlist,
      isWishlisted, moveCartItemToWishlist, moveWishlistToCart]
  );
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function StoreProviders({ children }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <ShopProvider>{children}</ShopProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
