import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FaHeart, FaRegHeart, FaShoppingBag, FaTruck, FaCheck, FaMinus, FaPlus } from "react-icons/fa";
import { api, apiErrorMessage } from "../lib/api.js";
import { useAuth, useShop, useToast } from "../context/StoreContext.jsx";
import ProductCard from "../components/Card.jsx";
import { EmptyState, OutlineButton, PriceBlock, PrimaryButton, RatingStars, inputCls, labelCls } from "../components/ui.jsx";
import { formatINR, totalStock } from "../lib/format.js";
import dummyFallback from "../assets/tshirt1.jpg";

const VIEWED_KEY = "balvaure_recently_viewed_v2";

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, toggleWishlist, isWishlisted } = useShop();
  const toast = useToast();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [pincode, setPincode] = useState("");
  const [pincodeMsg, setPincodeMsg] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [related, setRelated] = useState([]);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: "", comment: "" });
  const [reviewBusy, setReviewBusy] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/products/${id}`);
      const p = res.data.data.product;
      setProduct(p);
      setNotFound(false);
      const firstInStock = p.sizes?.find((s) => s.stock > 0) || p.sizes?.[0];
      setSize(firstInStock?.label || "");
      setColor(p.colors?.[0] || "");
      setQty(1);
      setActiveImage(0);
      // recently viewed (product snapshots, max 8, excluding current)
      try {
        const prev = JSON.parse(localStorage.getItem(VIEWED_KEY) || "[]");
        const next = [p, ...prev.filter((x) => x._id !== p._id)].slice(0, 8);
        localStorage.setItem(VIEWED_KEY, JSON.stringify(next));
        setRecentlyViewed(next.filter((x) => x._id !== p._id));
      } catch { /* storage unavailable */ }
      api.get(`/reviews/product/${p._id}`)
        .then((r) => setReviews(r.data.data.reviews || []))
        .catch(() => setReviews([]));
      api.get(`/products/${p._id}/related`)
        .then((r) => setRelated(r.data.data.products || []))
        .catch(() => setRelated([]));
    } catch {
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8" aria-label="Loading product">
        <div className="grid gap-10 sm:grid-cols-2">
          <div className="skeleton aspect-[3/4] rounded-3xl" />
          <div>
            <div className="skeleton h-8 w-2/3 rounded" />
            <div className="skeleton mt-4 h-6 w-1/3 rounded" />
            <div className="skeleton mt-8 h-40 rounded-2xl" />
          </div>
        </div>
      </main>
    );
  }

  if (notFound || !product) {
    return (
      <main className="mx-auto max-w-7xl px-4 lg:px-8">
        <EmptyState
          icon="!"
          title="Product not found"
          message="This product may have been removed or the link is incorrect."
          action={<Link to="/search" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white">Browse all products</Link>}
        />
      </main>
    );
  }

  const selectedSize = product.sizes?.find((s) => s.label === size);
  const stock = selectedSize ? selectedSize.stock : totalStock(product);
  const images = product.images?.length ? product.images : [];
  const wished = isWishlisted(product._id);
  const specs = product.specifications && Object.keys(product.specifications).length
    ? Object.entries(product.specifications)
    : null;

  const handleAdd = async (goToBag = false) => {
    if (!size) { toast.error("Please select a size"); return; }
    setBusy(true);
    try {
      await addToCart(product, size, qty);
      if (goToBag) navigate("/bag");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not add to bag"));
    } finally { setBusy(false); }
  };

  const checkPincode = (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pincode.trim())) {
      setPincodeMsg({ ok: false, text: "Please enter a valid 6-digit pincode." });
      return;
    }
    const date = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);
    setPincodeMsg({
      ok: true,
      text: `Delivery available to ${pincode.trim()} by ${date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}. Free shipping over ₹999.`,
    });
  };

  const submitReview = async (e) => {
    e.preventDefault();
    setReviewBusy(true);
    try {
      await api.post(`/reviews/product/${product._id}`, reviewForm);
      toast.success("Thanks! Your review is live.");
      setReviewForm({ rating: 5, title: "", comment: "" });
      const [revRes, prodRes] = await Promise.all([
        api.get(`/reviews/product/${product._id}`),
        api.get(`/products/${product._id}`),
      ]);
      setReviews(revRes.data.data.reviews || []);
      setProduct(prodRes.data.data.product);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not submit review"));
    } finally { setReviewBusy(false); }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link to="/" className="hover:text-accentdark">Home</Link> /{" "}
        {product.category && (
          <>
            <Link to={`/shop/${product.category.slug}`} className="hover:text-accentdark">{product.category.name}</Link> /{" "}
          </>
        )}
        <span className="font-medium text-ink">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <section aria-label="Product images">
          <div className="overflow-hidden rounded-3xl border border-line bg-white">
            <img
              src={images[activeImage] || dummyFallback}
              alt={product.name}
              onError={(e) => { if (!e.currentTarget.src.includes("tshirt1")) e.currentTarget.src = dummyFallback; }}
              className="aspect-[3/4] w-full bg-beige object-cover object-center sm:aspect-[4/5]"
            />
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-3">
              {images.map((src, i) => (
                <button
                  key={i}
                  onClick={() => setActiveImage(i)}
                  aria-label={`View image ${i + 1}`}
                  aria-pressed={activeImage === i}
                  className={`overflow-hidden rounded-xl border-2 transition ${activeImage === i ? "border-ink" : "border-transparent opacity-70 hover:opacity-100"}`}
                >
                  <img src={src} alt="" className="h-20 w-16 object-cover" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section aria-label="Product details">
          {product.brand && (
            <Link to={`/search?brand=${product.brand.slug}`} className="text-xs font-bold uppercase tracking-widest text-accentdark hover:underline">
              {product.brand.name}
            </Link>
          )}
          <h1 className="mt-2 font-display text-3xl font-bold leading-tight sm:text-4xl">{product.name}</h1>
          <div className="mt-3 flex items-center gap-3">
            <RatingStars rating={product.ratingAverage || 0} size={16} />
            <span className="text-sm text-muted">{product.ratingCount || 0} reviews</span>
            {product.sku && <span className="text-xs text-muted">SKU: {product.sku}</span>}
          </div>

          <div className="mt-4">
            <PriceBlock product={product} large />
            <p className="mt-1 text-xs text-muted">Inclusive of all taxes</p>
          </div>

          {product.description && (
            <p className="mt-5 leading-relaxed text-ink/80">{product.description}</p>
          )}

          {product.colors?.length > 0 && (
            <div className="mt-6">
              <h2 className="text-sm font-bold">Colour: <span className="font-medium">{color}</span></h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    aria-pressed={color === c}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                      color === c ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.sizes?.length > 0 && (
            <div className="mt-6">
              <h2 className="text-sm font-bold">Select Size</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {product.sizes.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    disabled={s.stock === 0}
                    onClick={() => setSize(s.label)}
                    aria-pressed={size === s.label}
                    className={`min-w-14 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                      size === s.label
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-white hover:border-ink"
                    } disabled:cursor-not-allowed disabled:opacity-35 disabled:line-through`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <p className={`mt-2 text-sm ${stock === 0 ? "font-semibold text-red-600" : stock <= 5 ? "text-amber-700" : "text-green-700"}`} aria-live="polite">
                {stock === 0 ? "Out of stock in this size" : stock <= 5 ? `Hurry — only ${stock} left` : "In stock"}
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-line bg-white">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1}
                aria-label="Decrease quantity"
                className="px-3.5 py-3 disabled:opacity-40"
              >
                <FaMinus className="text-xs" />
              </button>
              <span className="min-w-8 text-center text-sm font-bold" aria-label={`Quantity ${qty}`}>{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(stock || q + 1, q + 1))}
                disabled={stock > 0 && qty >= stock}
                aria-label="Increase quantity"
                className="px-3.5 py-3 disabled:opacity-40"
              >
                <FaPlus className="text-xs" />
              </button>
            </div>
            <PrimaryButton onClick={() => handleAdd(false)} disabled={busy || stock === 0}>
              <FaShoppingBag /> {busy ? "Adding…" : "Add to Bag"}
            </PrimaryButton>
            <OutlineButton
              onClick={async () => {
                try { await toggleWishlist(product); } catch (err) { toast.error(apiErrorMessage(err)); }
              }}
              aria-pressed={wished}
            >
              {wished ? <FaHeart className="text-red-500" /> : <FaRegHeart />} Wishlist
            </OutlineButton>
          </div>

          <form onSubmit={checkPincode} className="mt-8 rounded-2xl border border-line bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold">
              <FaTruck className="text-accentdark" /> Check delivery details
            </h2>
            <div className="mt-3 flex gap-2">
              <label className="sr-only" htmlFor="pincode-input">Pincode</label>
              <input
                id="pincode-input"
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Enter pincode"
                inputMode="numeric"
                className={inputCls}
              />
              <button type="submit" className="shrink-0 rounded-xl bg-ink px-5 text-sm font-semibold text-white hover:bg-accentdark">
                Check
              </button>
            </div>
            {pincodeMsg && (
              <p className={`mt-3 flex items-start gap-2 text-sm ${pincodeMsg.ok ? "text-green-700" : "text-red-600"}`} role="status">
                {pincodeMsg.ok && <FaCheck className="mt-0.5 shrink-0" />} {pincodeMsg.text}
              </p>
            )}
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted">
              <li>Free shipping on orders over ₹999 (otherwise ₹79)</li>
              <li>15-day easy returns & exchanges</li>
              <li>Cash on Delivery available</li>
            </ul>
          </form>

          {specs && (
            <div className="mt-8 rounded-2xl border border-line bg-white p-5">
              <h2 className="font-bold">Product Specifications</h2>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3">
                {specs.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{k}</dt>
                    <dd className="mt-0.5 text-sm">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </section>
      </div>

      <section className="mt-16" aria-label="Reviews">
        <h2 className="font-display text-2xl font-bold">Ratings & Reviews</h2>
        <div className="mt-2 flex items-center gap-3">
          <RatingStars rating={product.ratingAverage || 0} size={18} />
          <span className="text-sm text-muted">
            {product.ratingAverage ? `${product.ratingAverage} average from ${product.ratingCount} review(s)` : "No reviews yet"}
          </span>
        </div>

        {reviews.length === 0 ? (
          <p className="mt-6 rounded-2xl border border-dashed border-line bg-white px-4 py-10 text-center text-sm text-muted">
            Be the first to review this product after you receive it.
          </p>
        ) : (
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {reviews.map((r) => (
              <li key={r._id} className="rounded-2xl border border-line bg-white p-5">
                <div className="flex items-center justify-between">
                  <RatingStars rating={r.rating} size={13} />
                  <span className="text-xs text-muted">{new Date(r.createdAt).toLocaleDateString("en-IN")}</span>
                </div>
                {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
                {r.comment && <p className="mt-1 text-sm text-ink/80">{r.comment}</p>}
                <p className="mt-2 text-xs text-muted">{r.user?.fullName || r.user?.username}</p>
              </li>
            ))}
          </ul>
        )}

        {user ? (
          <form onSubmit={submitReview} className="mt-8 max-w-xl rounded-2xl border border-line bg-white p-5">
            <h3 className="font-bold">Write a review</h3>
            <p className="mt-1 text-xs text-muted">Only customers who have received this product can review it.</p>
            <div className="mt-4">
              <span className={labelCls} id="rating-label">Your rating</span>
              <div className="flex gap-1" role="radiogroup" aria-labelledby="rating-label">
                {[1, 2, 3, 4, 5].map((v) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={reviewForm.rating === v}
                    aria-label={`${v} star${v > 1 ? "s" : ""}`}
                    onClick={() => setReviewForm((f) => ({ ...f, rating: v }))}
                    className={`text-2xl leading-none ${v <= reviewForm.rating ? "text-accent" : "text-beige"}`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-4">
              <label className={labelCls} htmlFor="review-title">Title</label>
              <input id="review-title" value={reviewForm.title} onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))} className={inputCls} placeholder="Summary of your experience" />
            </div>
            <div className="mt-4">
              <label className={labelCls} htmlFor="review-comment">Review</label>
              <textarea id="review-comment" rows={3} value={reviewForm.comment} onChange={(e) => setReviewForm((f) => ({ ...f, comment: e.target.value }))} className={inputCls} placeholder="How was the fit and quality?" />
            </div>
            <PrimaryButton type="submit" disabled={reviewBusy} className="mt-4">
              {reviewBusy ? "Submitting…" : "Submit review"}
            </PrimaryButton>
          </form>
        ) : (
          <p className="mt-8 text-sm text-muted">
            <Link to={`/login?redirect=${encodeURIComponent(`/product/${product._id}`)}`} className="font-semibold text-accentdark hover:underline">
              Sign in
            </Link>{" "}
            to review a product you have purchased.
          </p>
        )}
      </section>

      {related.length > 0 && (
        <section className="mt-16" aria-label="Related products">
          <h2 className="font-display text-2xl font-bold">You may also like</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
            {related.slice(0, 4).map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        </section>
      )}

      {recentlyViewed.length > 0 && (
        <section className="mt-16" aria-label="Recently viewed">
          <h2 className="font-display text-2xl font-bold">Recently viewed</h2>
          <div className="no-scrollbar -mx-4 mt-6 flex gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:px-0">
            {recentlyViewed.map((p) => (
              <div key={p._id} className="w-[240px] shrink-0 sm:w-[280px]">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">Prices shown: {formatINR(product.price)} and up in this selection.</p>
        </section>
      )}
    </main>
  );
}
