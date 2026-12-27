import { Link } from "react-router-dom";
import { FaRegHeart, FaHeart } from "react-icons/fa";
import { useShop, useToast } from "../context/StoreContext.jsx";
import { PriceBlock, RatingStars } from "./ui.jsx";
import { discountPercent, productPath, totalStock } from "../lib/format.js";
import { apiErrorMessage } from "../lib/api.js";
import dummyFallback from "../assets/tshirt1.jpg";

export default function ProductCard({ product }) {
  const { toggleWishlist, isWishlisted, addToCart } = useShop();
  const toast = useToast();
  if (!product) return null;

  const wished = isWishlisted(product._id);
  const stock = totalStock(product);
  const off = discountPercent(product);
  const badge = product.isBestseller
    ? "BESTSELLER"
    : product.isNewArrival
      ? "NEW"
      : product.isTrending
        ? "TRENDING"
        : null;

  const handleWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await toggleWishlist(product);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not update wishlist"));
    }
  };

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await addToCart(product, product.sizes?.[0]?.label, 1);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not add to bag"));
    }
  };

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-card transition hover:shadow-soft">
      <Link to={productPath(product)} className="relative block bg-beige" aria-label={`View ${product.name}`}>
        <img
          src={product.images?.[0] || dummyFallback}
          alt={product.name}
          loading="lazy"
          onError={(e) => { if (!e.currentTarget.src.includes("tshirt1")) e.currentTarget.src = dummyFallback; }}
          className="aspect-[3/4] w-full object-cover object-center transition duration-500 group-hover:scale-[1.03]"
        />
        {badge && (
          <span className="absolute left-3 top-3 rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold tracking-wide text-white">
            {badge}
          </span>
        )}
        {off > 0 && (
          <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-green-700">
            {off}% OFF
          </span>
        )}
        {stock === 0 && (
          <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 bg-white/85 py-2 text-center text-xs font-bold tracking-widest text-ink">
            OUT OF STOCK
          </span>
        )}
      </Link>

      <button
        type="button"
        onClick={handleWishlist}
        aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
        aria-pressed={wished}
        className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-base shadow-card transition hover:scale-105"
      >
        {wished ? <FaHeart className="text-red-500" /> : <FaRegHeart className="text-ink" />}
      </button>

      <div className="flex flex-1 flex-col gap-1 p-4">
        <Link to={productPath(product)} className="text-[11px] font-bold uppercase tracking-wider text-muted">
          {product.brand?.name || "Balvaure"}
        </Link>
        <Link to={productPath(product)} className="line-clamp-1 font-semibold text-ink hover:text-accentdark">
          {product.name}
        </Link>
        <RatingStars rating={product.ratingAverage || 0} count={product.ratingCount || 0} />
        <div className="mt-1">
          <PriceBlock product={product} />
        </div>
        {stock > 0 && (
          <button
            type="button"
            onClick={handleQuickAdd}
            className="mt-3 rounded-full bg-cream py-2.5 text-sm font-semibold text-ink transition hover:bg-ink hover:text-white"
          >
            Add to Bag
          </button>
        )}
      </div>
    </article>
  );
}
