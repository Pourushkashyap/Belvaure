import { Link } from "react-router-dom";
import { FaHeart, FaShoppingBag } from "react-icons/fa";
import { useShop, useToast } from "../context/StoreContext.jsx";
import ProductCard from "../components/Card.jsx";
import { EmptyState } from "../components/ui.jsx";
import { totalStock } from "../lib/format.js";
import { apiErrorMessage } from "../lib/api.js";

export default function WishlistPage() {
  const { wishlist, moveWishlistToCart, toggleWishlist, shopLoading } = useShop();
  const toast = useToast();

  if (shopLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
        <div className="skeleton h-10 w-56 rounded" />
        <div className="skeleton mt-8 h-64 rounded-3xl" />
      </main>
    );
  }

  if (!wishlist.length) {
    return (
      <main className="mx-auto max-w-7xl px-4 lg:px-8">
        <EmptyState
          icon="♡"
          title="Your wishlist is empty"
          message="Tap the heart on any product to save it here for later."
          action={
            <Link to="/search" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-accentdark">
              Discover products
            </Link>
          }
        />
      </main>
    );
  }

  const move = async (p) => {
    try { await moveWishlistToCart(p); }
    catch (err) { toast.error(apiErrorMessage(err, "Could not move to bag")); }
  };
  const remove = async (p) => {
    try { await toggleWishlist(p); }
    catch (err) { toast.error(apiErrorMessage(err, "Could not update wishlist")); }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
      <h1 className="flex items-center gap-3 font-display text-3xl font-bold">
        <FaHeart className="text-red-500" /> My Wishlist <span className="text-muted">({wishlist.length})</span>
      </h1>
      <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {wishlist.map((p) => {
          const stock = totalStock(p);
          return (
            <div key={p._id} className="relative">
              <ProductCard product={p} />
              <div className="mt-3">
                {stock > 0 ? (
                  <>
                    <button
                      onClick={() => move(p)}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-ink py-2.5 text-sm font-semibold text-white transition hover:bg-accentdark"
                    >
                      <FaShoppingBag /> Move to Bag
                    </button>
                    <button onClick={() => remove(p)} className="mt-2 w-full text-sm font-medium text-red-600 hover:underline">
                      Remove
                    </button>
                  </>
                ) : (
                  <p className="rounded-full bg-cream py-2.5 text-center text-sm font-semibold text-muted">
                    Currently out of stock
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
