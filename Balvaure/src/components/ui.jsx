import { FaStar, FaRegStar, FaStarHalfAlt } from "react-icons/fa";
import { formatINR, discountPercent } from "../lib/format.js";

export function Spinner({ label = "Loading…" }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16" role="status" aria-label={label}>
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-beige border-t-accent" />
      <p className="text-sm text-muted">{label}</p>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i}>
          <div className="skeleton aspect-[3/4] rounded-2xl" />
          <div className="skeleton mt-3 h-4 w-3/4 rounded" />
          <div className="skeleton mt-2 h-4 w-1/2 rounded" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon = "○", title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-20 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-beige text-2xl text-accent" aria-hidden="true">
        {icon}
      </div>
      <h2 className="mt-5 font-display text-2xl">{title}</h2>
      {message && <p className="mt-2 max-w-sm text-sm text-muted">{message}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function RatingStars({ rating = 0, count, size = 14 }) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span className="inline-flex items-center gap-1 text-accent" aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }).map((_, i) => {
        if (i < full) return <FaStar key={i} size={size} />;
        if (i === full && half) return <FaStarHalfAlt key={i} size={size} />;
        return <FaRegStar key={i} size={size} />;
      })}
      {count !== undefined && <span className="ml-1 text-xs text-muted">({count})</span>}
      {rating > 0 && <span className="ml-1 text-xs font-semibold text-ink">{rating}</span>}
    </span>
  );
}

export function PriceBlock({ product, large = false }) {
  const off = discountPercent(product);
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <span className={`font-bold text-ink ${large ? "text-2xl" : "text-base"}`}>
        {formatINR(product.price)}
      </span>
      {product.originalPrice > product.price && (
        <>
          <span className={`text-muted line-through ${large ? "text-lg" : "text-sm"}`}>
            {formatINR(product.originalPrice)}
          </span>
          <span className="text-sm font-semibold text-green-700">{off}% OFF</span>
        </>
      )}
    </span>
  );
}

export function PrimaryButton({ children, ...props }) {
  return (
    <button
      {...props}
      className="inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white transition hover:bg-accentdark disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export function OutlineButton({ children, ...props }) {
  return (
    <button
      {...props}
      className="inline-flex items-center justify-center gap-2 rounded-full border border-ink/20 bg-white px-6 py-3 text-sm font-semibold text-ink transition hover:border-ink disabled:cursor-not-allowed disabled:opacity-50"
    >
      {children}
    </button>
  );
}

export const inputCls =
  "w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink placeholder:text-muted/70 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20";
export const labelCls = "mb-1.5 block text-sm font-medium text-ink";
