import { Link, useNavigate } from "react-router-dom";
import { FaMinus, FaPlus, FaTrash, FaHeart } from "react-icons/fa";
import { useAuth, useShop, useToast } from "../context/StoreContext.jsx";
import { EmptyState, PrimaryButton } from "../components/ui.jsx";
import { formatINR, productPath, sizeStock } from "../lib/format.js";
import { apiErrorMessage, shippingFor } from "../lib/api.js";

export default function Cart() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const {
    cartItems, subtotal, mrpTotal, updateCartItem, removeCartItem,
    moveCartItemToWishlist, shopLoading,
  } = useShop();

  if (shopLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8" aria-label="Loading bag">
        <div className="skeleton h-10 w-48 rounded" />
        <div className="skeleton mt-8 h-64 rounded-3xl" />
      </main>
    );
  }

  if (!cartItems.length) {
    return (
      <main className="mx-auto max-w-7xl px-4 lg:px-8">
        <EmptyState
          icon="🛍"
          title="Your bag is empty"
          message="Looks like you haven't added anything yet. Explore new arrivals and bestsellers."
          action={
            <Link to="/search" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-accentdark">
              Start shopping
            </Link>
          }
        />
      </main>
    );
  }

  const discount = Math.max(0, mrpTotal - subtotal);
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;

  const act = (fn) => async () => {
    try { await fn(); } catch (err) { toast.error(apiErrorMessage(err, "Could not update bag")); }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
      <h1 className="font-display text-3xl font-bold">Your Bag <span className="text-muted">({cartItems.length})</span></h1>
      {!user && (
        <p className="mt-3 rounded-xl border border-beige bg-white px-4 py-3 text-sm text-muted">
          You are shopping as a guest — your bag is saved on this device.{" "}
          <Link to={`/login?redirect=${encodeURIComponent("/bag")}`} className="font-semibold text-accentdark hover:underline">
            Sign in
          </Link>{" "}
          to sync it to your account permanently.
        </p>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <ul className="space-y-4">
          {cartItems.map((item) => {
            const p = item.product;
            const stock = sizeStock(p, item.size);
            return (
              <li key={item.id} className="flex gap-4 rounded-2xl border border-line bg-white p-4 shadow-card">
                <Link to={productPath(p)} className="shrink-0">
                  <img src={p.images?.[0] || ""} alt={p.name} className="h-32 w-24 rounded-xl object-cover sm:h-36 sm:w-28" />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{p.brand?.name || "Balvaure"}</p>
                  <Link to={productPath(p)} className="line-clamp-1 font-semibold hover:text-accentdark">{p.name}</Link>
                  <p className="mt-1 text-sm text-muted">
                    Size:{" "}
                    <span className="font-medium text-ink">{item.size || "Free Size"}</span>
                    {p.sizes?.length > 1 && (
                      <select
                        aria-label="Change size"
                        value={item.size}
                        onChange={(e) => act(() => updateCartItem(item, { size: e.target.value }))()}
                        className="ml-2 rounded-lg border border-line bg-cream px-2 py-1 text-xs font-semibold outline-none"
                      >
                        {p.sizes.map((s) => (
                          <option key={s.label} value={s.label} disabled={s.stock === 0}>{s.label}</option>
                        ))}
                      </select>
                    )}
                  </p>
                  <div className="mt-3 flex flex-wrap items-baseline gap-x-2">
                    <span className="font-bold">{formatINR(p.price * item.quantity)}</span>
                    {p.originalPrice > p.price && (
                      <>
                        <span className="text-sm text-muted line-through">{formatINR(p.originalPrice * item.quantity)}</span>
                        <span className="text-sm font-semibold text-green-700">
                          {Math.round(((p.originalPrice - p.price) / p.originalPrice) * 100)}% OFF
                        </span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted">{formatINR(p.price)} each{stock !== null && stock <= 5 ? ` · Only ${stock} left in this size` : ""}</p>

                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <div className="flex items-center rounded-full border border-line">
                      <button
                        onClick={act(() => updateCartItem(item, { quantity: Math.max(0, item.quantity - 1) }))}
                        aria-label="Decrease quantity"
                        className="px-3 py-2"
                      >
                        <FaMinus className="text-xs" />
                      </button>
                      <span className="min-w-7 text-center text-sm font-bold">{item.quantity}</span>
                      <button
                        onClick={act(() => updateCartItem(item, { quantity: item.quantity + 1 }))}
                        aria-label="Increase quantity"
                        className="px-3 py-2"
                      >
                        <FaPlus className="text-xs" />
                      </button>
                    </div>
                    <button onClick={act(() => removeCartItem(item))} className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:underline">
                      <FaTrash className="text-xs" /> Remove
                    </button>
                    <button onClick={act(() => moveCartItemToWishlist(item))} className="inline-flex items-center gap-1.5 text-sm font-medium text-accentdark hover:underline">
                      <FaHeart className="text-xs" /> Move to wishlist
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <aside className="rounded-3xl border border-line bg-white p-6 shadow-card lg:sticky lg:top-32" aria-label="Price details">
          <h2 className="font-bold">Price Details</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Total MRP</dt>
              <dd>{formatINR(mrpTotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Discount on MRP</dt>
              <dd className="font-semibold text-green-700">− {formatINR(discount)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Subtotal</dt>
              <dd>{formatINR(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Delivery charges</dt>
              <dd>{shipping === 0 ? <span className="font-semibold text-green-700">FREE</span> : formatINR(shipping)}</dd>
            </div>
            {shipping > 0 && (
              <p className="rounded-lg bg-cream px-3 py-2 text-xs text-muted">
                Add {formatINR(999 - subtotal)} more for FREE shipping.
              </p>
            )}
            <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
              <dt>Total Amount</dt>
              <dd>{formatINR(total)}</dd>
            </div>
          </dl>
          {user ? (
            <PrimaryButton className="mt-6 w-full" onClick={() => navigate("/checkout")}>
              Proceed to Checkout
            </PrimaryButton>
          ) : (
            <PrimaryButton className="mt-6 w-full" onClick={() => navigate(`/login?redirect=${encodeURIComponent("/checkout")}`)}>
              Sign in to Checkout
            </PrimaryButton>
          )}
          <Link to="/search" className="mt-3 block text-center text-sm font-semibold text-accentdark hover:underline">
            Continue shopping
          </Link>
        </aside>
      </div>
    </main>
  );
}
