import { useEffect, useState } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { FaFilter, FaTimes } from "react-icons/fa";
import { api } from "../lib/api.js";
import ProductCard from "../components/Card.jsx";
import { EmptyState, OutlineButton, ProductGridSkeleton, inputCls, labelCls } from "../components/ui.jsx";
import { formatINR } from "../lib/format.js";

const ALL_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "28", "30", "32", "34", "36", "UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "Free Size", "Standard"];

export default function Shop({ mode = "category" }) {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const q = mode === "search" ? searchParams.get("q") || "" : "";
  const brandSlug = searchParams.get("brand") || "";
  const flag = searchParams.get("flag") || "";

  const [category, setCategory] = useState(null);
  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("newest");
  const [selectedBrand, setSelectedBrand] = useState(brandSlug);
  const [selectedSizes, setSelectedSizes] = useState([]);
  const [selectedColors, setSelectedColors] = useState([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [colorOptions, setColorOptions] = useState([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { setSelectedBrand(brandSlug); }, [brandSlug]);
  useEffect(() => { setPage(1); }, [slug, q, flag, selectedBrand, selectedSizes, selectedColors, minPrice, maxPrice, sort]);
  useEffect(() => { setColorOptions([]); setSelectedColors([]); }, [slug, q, flag]);

  useEffect(() => {
    api.get("/brands").then((r) => setBrands(r.data.data.items)).catch(() => setBrands([]));
    if (mode === "category" && slug) {
      api.get("/categories").then((r) => {
        const found = (r.data.data.items || []).find((c) => c.slug === slug);
        setCategory(found || null);
      }).catch(() => setCategory(null));
    } else setCategory(null);
  }, [mode, slug]);

  useEffect(() => {
    api
      .get("/products", {
        params: {
          category: mode === "category" ? slug : undefined,
          search: q || undefined,
          brand: selectedBrand || undefined,
          flag: flag || undefined,
          size: selectedSizes.length ? selectedSizes.join(",") : undefined,
          color: selectedColors.length ? selectedColors.join(",") : undefined,
          minPrice: minPrice || undefined,
          maxPrice: maxPrice || undefined,
          sort,
          page,
          limit: 12,
        },
      })
      .then((r) => {
        const list = r.data.data.products;
        setProducts(list);
        setTotal(r.data.data.total);
        setTotalPages(r.data.data.totalPages);
        // collect colour options from this result set
        const colors = new Set();
        list.forEach((p) => (p.colors || []).forEach((c) => colors.add(c)));
        setColorOptions((prev) => [...new Set([...prev, ...colors])]);
        setError("");
      })
      .catch(() => { setProducts([]); setError("Could not load products. Please try again."); });
  }, [mode, slug, q, flag, selectedBrand, selectedSizes, selectedColors, minPrice, maxPrice, sort, page]);

  const title = mode === "search"
    ? q
      ? `Results for “${q}”`
      : flag
        ? flag === "isNewArrival" ? "New Arrivals" : flag === "isBestseller" ? "Best Sellers" : "Trending Now"
        : "All Products"
    : category?.name || slug?.replace(/-/g, " ");

  const clearFilters = () => {
    setSelectedBrand(""); setSelectedSizes([]); setSelectedColors([]);
    setMinPrice(""); setMaxPrice(""); setSort("newest");
    if (brandSlug) {
      const next = new URLSearchParams(searchParams);
      next.delete("brand");
      setSearchParams(next, { replace: true });
    }
  };

  const activeFilterCount =
    (selectedBrand ? 1 : 0) + selectedSizes.length + selectedColors.length +
    (minPrice ? 1 : 0) + (maxPrice ? 1 : 0);

  const filterPanel = (
    <div className="space-y-7">
      <div>
        <h3 className={labelCls}>Brand</h3>
        <div className="space-y-2">
          {brands.map((b) => (
            <label key={b._id} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="radio"
                name="brand-filter"
                checked={selectedBrand === b.slug}
                onChange={() => setSelectedBrand(b.slug)}
                className="accent-[#9a6b4f]"
              />
              {b.name}
            </label>
          ))}
          {brands.length === 0 && <p className="text-sm text-muted">No brands available</p>}
        </div>
      </div>

      <div>
        <h3 className={labelCls}>Price (₹)</h3>
        <div className="flex items-center gap-2">
          <input
            type="number" min="0" value={minPrice} placeholder="Min" aria-label="Minimum price"
            onChange={(e) => setMinPrice(e.target.value)} className={inputCls}
          />
          <span className="text-muted">–</span>
          <input
            type="number" min="0" value={maxPrice} placeholder="Max" aria-label="Maximum price"
            onChange={(e) => setMaxPrice(e.target.value)} className={inputCls}
          />
        </div>
        {(minPrice || maxPrice) && (
          <p className="mt-2 text-xs text-muted">
            Showing {formatINR(minPrice || 0)} – {maxPrice ? formatINR(maxPrice) : "any"}
          </p>
        )}
      </div>

      <div>
        <h3 className={labelCls}>Size</h3>
        <div className="flex flex-wrap gap-2">
          {ALL_SIZES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={selectedSizes.includes(s)}
              onClick={() =>
                setSelectedSizes((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]))
              }
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                selectedSizes.includes(s)
                  ? "border-ink bg-ink text-white"
                  : "border-line bg-white hover:border-ink"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {colorOptions.length > 0 && (
        <div>
          <h3 className={labelCls}>Colour</h3>
          <div className="flex flex-wrap gap-2">
            {colorOptions.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={selectedColors.includes(c)}
                onClick={() =>
                  setSelectedColors((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))
                }
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  selectedColors.includes(c)
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-white hover:border-ink"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
      <nav aria-label="Breadcrumb" className="text-sm text-muted">
        <Link to="/" className="hover:text-accentdark">Home</Link> /{" "}
        <span className="font-medium text-ink">{title}</span>
      </nav>

      {mode === "category" && category?.image && (
        <div className="relative mt-4 overflow-hidden rounded-3xl">
          <img src={category.image} alt={category.name} className="h-44 w-full object-cover object-[center_25%] sm:h-56" />
          <div className="absolute inset-0 bg-gradient-to-r from-cream/95 via-cream/70 to-transparent" />
          <div className="absolute inset-0 flex flex-col justify-center px-6 sm:px-10">
            <h1 className="font-display text-3xl font-bold sm:text-4xl">{category.name}</h1>
            {category.description && <p className="mt-1 max-w-md text-sm text-ink/75">{category.description}</p>}
          </div>
        </div>
      )}
      {mode !== "category" && <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">{title}</h1>}
      {mode === "category" && !category?.image && <h1 className="mt-4 font-display text-3xl font-bold capitalize sm:text-4xl">{title}</h1>}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <p className="shrink-0 text-sm text-muted" aria-live="polite">
          {products === null ? "Loading…" : `${total} product${total === 1 ? "" : "s"}`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold lg:hidden"
            onClick={() => setFiltersOpen(true)}
          >
            <FaFilter /> Filters{activeFilterCount > 0 && ` (${activeFilterCount})`}
          </button>
          <label className="sr-only" htmlFor="sort-select">Sort products</label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="max-w-[168px] rounded-full border border-line bg-white px-4 py-2 text-sm font-medium outline-none focus:border-accent sm:max-w-none"
          >
            <option value="newest">Newest first</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Top rated</option>
            <option value="popularity">Most popular</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className="hidden lg:block" aria-label="Product filters">
          <div className="sticky top-32 rounded-2xl border border-line bg-white p-5">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-bold">Filters</h2>
              {activeFilterCount > 0 && (
                <button onClick={clearFilters} className="text-xs font-semibold text-accentdark hover:underline">
                  Clear all ({activeFilterCount})
                </button>
              )}
            </div>
            {filterPanel}
          </div>
        </aside>

        <section aria-label="Products">
          {error && (
            <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
          )}
          {products === null ? (
            <ProductGridSkeleton count={8} />
          ) : products.length === 0 ? (
            error ? (
              <EmptyState
                icon="!"
                title="Couldn't load products"
                message="The catalogue didn't respond. Check your connection and try again."
                action={
                  <OutlineButton onClick={() => window.location.reload()}>Try again</OutlineButton>
                }
              />
            ) : (
              <EmptyState
                icon="⌕"
                title="No products found"
                message="Try a different search term or clear your filters to see more products."
                action={
                  <div className="flex flex-wrap justify-center gap-3">
                    <OutlineButton onClick={clearFilters}>Clear filters</OutlineButton>
                    <Link to="/" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-accentdark">
                      Continue shopping
                    </Link>
                  </div>
                }
              />
            )
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:gap-6 xl:grid-cols-3">
                {products.map((p) => <ProductCard key={p._id} product={p} />)}
              </div>
              {totalPages > 1 && (
                <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Pagination">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40"
                  >
                    Previous
                  </button>
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setPage(i + 1)}
                      aria-current={page === i + 1 ? "page" : undefined}
                      className={`h-10 w-10 rounded-full text-sm font-semibold ${
                        page === i + 1 ? "bg-ink text-white" : "border border-line bg-white"
                      }`}
                    >
                      {i + 1}
                    </button>
                  ))}
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold disabled:opacity-40"
                  >
                    Next
                  </button>
                </nav>
              )}
            </>
          )}
        </section>
      </div>

      {filtersOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setFiltersOpen(false)} />
          <div className="absolute bottom-0 left-0 top-16 overflow-y-auto rounded-t-3xl bg-white p-5">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-bold">Filters</h2>
              <button onClick={() => setFiltersOpen(false)} aria-label="Close filters" className="text-xl">
                <FaTimes />
              </button>
            </div>
            {filterPanel}
            <button
              onClick={() => setFiltersOpen(false)}
              className="mt-8 w-full rounded-full bg-ink py-3.5 text-sm font-semibold text-white"
            >
              Show {total} products
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
