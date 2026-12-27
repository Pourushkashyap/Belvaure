import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  FaChartBar, FaBox, FaShoppingCart, FaUsers, FaTicketAlt, FaPlus, FaEdit, FaTrash, FaImage,
} from "react-icons/fa";
import { api, apiErrorMessage } from "../lib/api.js";
import { useAuth, useToast } from "../context/StoreContext.jsx";
import { PrimaryButton, Spinner, inputCls, labelCls } from "../components/ui.jsx";
import { formatINR } from "../lib/format.js";

const TABS = [
  { id: "overview", label: "Overview", icon: FaChartBar },
  { id: "products", label: "Products", icon: FaBox },
  { id: "orders", label: "Orders", icon: FaShoppingCart },
  { id: "users", label: "Users", icon: FaUsers },
  { id: "coupons", label: "Coupons", icon: FaTicketAlt },
];

const ORDER_STATUSES = ["Placed", "Processing", "Shipped", "OutForDelivery", "Delivered", "Cancelled", "Returned"];
const th = "px-4 py-3 text-left text-xs font-bold uppercase tracking-wide text-muted";
const td = "px-4 py-3 text-sm";

function BarList({ items, labelKey, valueKey, format = (v) => v }) {
  const max = Math.max(1, ...items.map((i) => Number(i[valueKey]) || 0));
  return (
    <ul className="space-y-3">
      {items.map((item, i) => (
        <li key={i}>
          <div className="flex justify-between text-sm">
            <span className="font-medium">{item[labelKey] || item._id || "—"}</span>
            <span className="text-muted">{format(item[valueKey])}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-beige">
            <div className="h-2 rounded-full bg-accent" style={{ width: `${(Number(item[valueKey]) / max) * 100}%` }} />
          </div>
        </li>
      ))}
      {items.length === 0 && <li className="text-sm text-muted">No data yet.</li>}
    </ul>
  );
}

function ProductForm({ initial, brands, categories, onClose, onSaved }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState(() => ({
    name: initial?.name || "",
    sku: initial?.sku || "",
    brand: initial?.brand?._id || initial?.brand || "",
    category: initial?.category?._id || initial?.category || "",
    description: initial?.description || "",
    price: initial?.price ?? "",
    originalPrice: initial?.originalPrice ?? "",
    imagesText: (initial?.images || []).join("\n"),
    sizes: initial?.sizes?.length ? initial.sizes.map((s) => ({ ...s })) : [{ label: "Free Size", stock: 10 }],
    colors: (initial?.colors || []).join(", "),
    tags: (initial?.tags || []).join(", "),
    isNewArrival: Boolean(initial?.isNewArrival),
    isTrending: Boolean(initial?.isTrending),
    isBestseller: Boolean(initial?.isBestseller),
    isActive: initial ? Boolean(initial.isActive) : true,
    specsText: initial?.specifications
      ? Object.entries(initial.specifications).map(([k, v]) => `${k}: ${v}`).join("\n")
      : "",
  }));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const uploadFiles = async (e) => {
    const files = e.target.files;
    if (!files?.length) return;
    const data = new FormData();
    [...files].forEach((f) => data.append("images", f));
    setUploading(true);
    try {
      const res = await api.post("/products/upload-images", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const urls = res.data.data.urls || [];
      setForm((f) => ({ ...f, imagesText: [f.imagesText, ...urls].filter(Boolean).join("\n") }));
      toast.success(`Uploaded ${urls.length} image(s)`);
    } catch (err) {
      toast.error(
        err.response?.data?.code === "IMAGE_STORAGE_NOT_CONFIGURED"
          ? "Cloud storage (Cloudinary) is not configured — paste image URLs instead (see DEVELOPMENT_PROGRESS.md)."
          : apiErrorMessage(err, "Upload failed")
      );
    } finally { setUploading(false); e.target.value = ""; }
  };

  const submit = async (e) => {
    e.preventDefault();
    const specifications = {};
    form.specsText.split("\n").forEach((line) => {
      const idx = line.indexOf(":");
      if (idx > 0) specifications[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    });
    const payload = {
      name: form.name, sku: form.sku, brand: form.brand, category: form.category,
      description: form.description,
      price: Number(form.price), originalPrice: Number(form.originalPrice || 0),
      images: form.imagesText.split("\n").map((s) => s.trim()).filter(Boolean),
      sizes: form.sizes.filter((s) => s.label.trim()).map((s) => ({ label: s.label.trim(), stock: Number(s.stock) || 0 })),
      colors: form.colors.split(",").map((s) => s.trim()).filter(Boolean),
      tags: form.tags.split(",").map((s) => s.trim()).filter(Boolean),
      isNewArrival: form.isNewArrival, isTrending: form.isTrending,
      isBestseller: form.isBestseller, isActive: form.isActive,
      specifications,
    };
    setBusy(true);
    try {
      if (initial) await api.put(`/products/${initial._id}`, payload);
      else await api.post("/products", payload);
      toast.success(initial ? "Product updated" : "Product created");
      onSaved();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not save product"));
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-cream p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="p-name">Product name</label>
          <input id="p-name" required value={form.name} onChange={set("name")} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="p-sku">SKU</label>
          <input id="p-sku" value={form.sku} onChange={set("sku")} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="p-brand">Brand</label>
          <select id="p-brand" required value={form.brand} onChange={set("brand")} className={inputCls}>
            <option value="">Select brand</option>
            {brands.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="p-cat">Category</label>
          <select id="p-cat" required value={form.category} onChange={set("category")} className={inputCls}>
            <option value="">Select category</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="p-price">Price (₹)</label>
          <input id="p-price" type="number" min="0" required value={form.price} onChange={set("price")} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="p-mrp">Original price / MRP (₹)</label>
          <input id="p-mrp" type="number" min="0" value={form.originalPrice} onChange={set("originalPrice")} className={inputCls} />
        </div>
      </div>

      <div>
        <label className={labelCls} htmlFor="p-desc">Description</label>
        <textarea id="p-desc" rows={3} value={form.description} onChange={set("description")} className={inputCls} />
      </div>

      <div>
        <label className={labelCls} htmlFor="p-images">Image URLs (one per line)</label>
        <textarea id="p-images" rows={3} value={form.imagesText} onChange={set("imagesText")} className={inputCls} placeholder="https://…/photo.jpg" />
        <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold hover:border-ink">
          <FaImage /> {uploading ? "Uploading…" : "Upload images (Cloudinary)"}
          <input type="file" accept="image/*" multiple className="hidden" onChange={uploadFiles} disabled={uploading} />
        </label>
      </div>

      <div>
        <span className={labelCls}>Sizes & stock</span>
        <div className="space-y-2">
          {form.sizes.map((s, i) => (
            <div key={i} className="flex gap-2">
              <input
                value={s.label} aria-label="Size label"
                onChange={(e) => setForm((f) => ({ ...f, sizes: f.sizes.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) }))}
                className={inputCls} placeholder="Size e.g. M"
              />
              <input
                type="number" min="0" value={s.stock} aria-label="Stock"
                onChange={(e) => setForm((f) => ({ ...f, sizes: f.sizes.map((x, j) => (j === i ? { ...x, stock: e.target.value } : x)) }))}
                className={`${inputCls} max-w-32`} placeholder="Stock"
              />
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, sizes: f.sizes.filter((_, j) => j !== i) }))}
                className="px-2 text-red-600" aria-label="Remove size"
              >
                <FaTrash />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setForm((f) => ({ ...f, sizes: [...f.sizes, { label: "", stock: 0 }] }))}
          className="mt-2 text-sm font-semibold text-accentdark hover:underline"
        >
          + Add size
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="p-colors">Colours (comma separated)</label>
          <input id="p-colors" value={form.colors} onChange={set("colors")} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor="p-tags">Tags (comma separated)</label>
          <input id="p-tags" value={form.tags} onChange={set("tags")} className={inputCls} />
        </div>
      </div>

      <div>
        <label className={labelCls} htmlFor="p-specs">Specifications (one per line: Key: Value)</label>
        <textarea id="p-specs" rows={3} value={form.specsText} onChange={set("specsText")} className={inputCls} placeholder={"Material: Cotton\nFit: Oversized"} />
      </div>

      <div className="flex flex-wrap gap-5">
        {[["isNewArrival", "New arrival"], ["isTrending", "Trending"], ["isBestseller", "Best seller"], ["isActive", "Active / visible"]].map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={Boolean(form[k])} onChange={set(k)} className="accent-[#9a6b4f]" />
            {label}
          </label>
        ))}
      </div>

      <div className="flex gap-3">
        <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving…" : initial ? "Update product" : "Create product"}</PrimaryButton>
        <button type="button" onClick={onClose} className="rounded-full border border-line bg-white px-6 py-3 text-sm font-semibold hover:border-ink">
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function Admin() {
  const { user, authLoading } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [products, setProducts] = useState(null);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState(null);
  const [users, setUsers] = useState(null);
  const [coupons, setCoupons] = useState(null);
  const [editingProduct, setEditingProduct] = useState(undefined);
  const [couponForm, setCouponForm] = useState({ code: "", type: "percent", value: "", minOrderAmount: 0, maxDiscount: 0, expiresAt: "", usageLimit: 0, description: "" });
  const [catalogForm, setCatalogForm] = useState({ kind: "category", name: "", image: "" });
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const [s, p, b, c, o, u, cp] = await Promise.allSettled([
      api.get("/admin/stats"),
      api.get("/products?limit=48"),
      api.get("/brands"),
      api.get("/categories"),
      api.get("/orders/admin"),
      api.get("/admin/users"),
      api.get("/coupons"),
    ]);
    if (s.status === "fulfilled") setStats(s.value.data.data);
    if (p.status === "fulfilled") setProducts(p.value.data.data.products);
    if (b.status === "fulfilled") setBrands(b.value.data.data.items);
    if (c.status === "fulfilled") setCategories(c.value.data.data.items);
    if (o.status === "fulfilled") setOrders(o.value.data.data.orders);
    if (u.status === "fulfilled") setUsers(u.value.data.data.users);
    if (cp.status === "fulfilled") setCoupons(cp.value.data.data.coupons);
  };

  useEffect(() => { if (user?.role === "admin") load(); }, [user?._id]); // eslint-disable-line

  if (authLoading) return <main className="px-4 py-16"><Spinner label="Checking access…" /></main>;
  if (!user || user.role !== "admin") return <Navigate to={user ? "/account" : "/login?redirect=%2Fadmin"} replace />;

  const act = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); if (okMsg) toast.success(okMsg); await load(); }
    catch (err) { toast.error(apiErrorMessage(err)); }
    finally { setBusy(false); }
  };

  const updateOrderStatus = (id, status) =>
    act(() => api.patch(`/orders/${id}/status`, { status }), "Order updated");

  const updateUser = (id, body) => act(() => api.patch(`/admin/users/${id}`, body), "User updated");

  const submitCoupon = (e) => {
    e.preventDefault();
    act(() => api.post("/coupons", {
      ...couponForm,
      value: Number(couponForm.value),
      minOrderAmount: Number(couponForm.minOrderAmount || 0),
      maxDiscount: Number(couponForm.maxDiscount || 0),
      usageLimit: Number(couponForm.usageLimit || 0),
      expiresAt: new Date(couponForm.expiresAt).toISOString(),
    }), "Coupon created").then(() =>
      setCouponForm({ code: "", type: "percent", value: "", minOrderAmount: 0, maxDiscount: 0, expiresAt: "", usageLimit: 0, description: "" })
    );
  };

  const submitCatalog = (e) => {
    e.preventDefault();
    const endpoint = catalogForm.kind === "category" ? "/categories" : "/brands";
    act(() => api.post(endpoint, { name: catalogForm.name, image: catalogForm.image }), "Saved").then(() =>
      setCatalogForm({ kind: "category", name: "", image: "" })
    );
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
      <h1 className="font-display text-3xl font-bold">Admin Dashboard</h1>
      <p className="mt-1 text-sm text-muted">Manage products, orders, customers and offers.</p>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Admin sections">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${tab === id ? "bg-ink text-white" : "border border-line bg-white hover:border-ink"}`}
          >
            <Icon /> {label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <section className="mt-8" aria-label="Overview">
          {!stats ? <Spinner label="Loading dashboard…" /> : (
            <>
              <dl className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                {[
                  ["Total revenue", formatINR(stats.totalRevenue)],
                  ["Orders", stats.totalOrders],
                  ["Pending orders", stats.pendingOrders],
                  ["Products", stats.totalProducts],
                  ["Customers", stats.totalUsers],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-line bg-white p-5 shadow-card">
                    <dt className="text-xs font-bold uppercase tracking-wide text-muted">{label}</dt>
                    <dd className="mt-1 font-display text-2xl font-bold">{value}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
                <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                  <h2 className="font-bold">Category performance (revenue)</h2>
                  <div className="mt-4"><BarList items={stats.categoryPerformance} labelKey="_id" valueKey="revenue" format={(v) => formatINR(v)} /></div>
                </div>
                <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                  <h2 className="font-bold">Best-selling products</h2>
                  <div className="mt-4"><BarList items={stats.bestSellers} labelKey="name" valueKey="qty" format={(v) => `${v} sold`} /></div>
                  <h2 className="mt-6 font-bold">Sales by month</h2>
                  <div className="mt-4"><BarList items={stats.salesByMonth} labelKey="_id" valueKey="revenue" format={(v) => formatINR(v)} /></div>
                </div>
                <div className="rounded-2xl border border-line bg-white p-5 shadow-card">
                  <h2 className="font-bold">Low stock (under 5)</h2>
                  {stats.lowStockProducts.length === 0 ? (
                    <p className="mt-3 text-sm text-muted">Nothing is low right now.</p>
                  ) : (
                    <ul className="mt-3 space-y-2 text-sm">
                      {stats.lowStockProducts.map((p) => (
                        <li key={p._id} className="flex justify-between gap-2">
                          <span className="min-w-0 truncate">{p.name}</span>
                          <span className="shrink-0 font-semibold text-amber-700">
                            {p.sizes.filter((s) => s.stock < 5).map((s) => `${s.label}: ${s.stock}`).join(", ")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
                <h2 className="px-5 pt-5 font-bold">Recent orders</h2>
                <table className="mt-2 w-full min-w-[640px]">
                  <thead><tr className="border-b border-line"><th className={th}>Order</th><th className={th}>Customer</th><th className={th}>Status</th><th className={th}>Payment</th><th className={th}>Total</th></tr></thead>
                  <tbody>
                    {stats.recentOrders.map((o) => (
                      <tr key={o._id} className="border-b border-line last:border-0">
                        <td className={td}>#{String(o._id).slice(-8).toUpperCase()}</td>
                        <td className={td}>{o.user?.email || "—"}</td>
                        <td className={td}>{o.status}</td>
                        <td className={td}>{o.paymentStatus}</td>
                        <td className={td}>{formatINR(o.total)}</td>
                      </tr>
                    ))}
                    {stats.recentOrders.length === 0 && <tr><td colSpan={5} className={td}>No orders yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}

      {tab === "products" && (
        <section className="mt-8" aria-label="Products">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Products ({products?.length ?? 0} shown)</h2>
            {editingProduct === undefined && (
              <PrimaryButton onClick={() => setEditingProduct(null)}><FaPlus /> Add product</PrimaryButton>
            )}
          </div>

          {editingProduct !== undefined && (
            <div className="mt-5">
              <ProductForm
                key={editingProduct?._id || "new"}
                initial={editingProduct}
                brands={brands}
                categories={categories}
                onClose={() => setEditingProduct(undefined)}
                onSaved={async () => { setEditingProduct(undefined); await load(); }}
              />
            </div>
          )}

          <form onSubmit={submitCatalog} className="mt-6 grid gap-3 rounded-2xl border border-line bg-white p-5 shadow-card sm:grid-cols-[180px_1fr_1fr_auto]">
            <div>
              <label className={labelCls} htmlFor="cat-kind">Add</label>
              <select id="cat-kind" value={catalogForm.kind} onChange={(e) => setCatalogForm({ ...catalogForm, kind: e.target.value })} className={inputCls}>
                <option value="category">Category</option>
                <option value="brand">Brand</option>
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="cat-name">Name</label>
              <input id="cat-name" required value={catalogForm.name} onChange={(e) => setCatalogForm({ ...catalogForm, name: e.target.value })} className={inputCls} placeholder="e.g. Footwear" />
            </div>
            <div>
              <label className={labelCls} htmlFor="cat-image">Image URL (optional)</label>
              <input id="cat-image" value={catalogForm.image} onChange={(e) => setCatalogForm({ ...catalogForm, image: e.target.value })} className={inputCls} />
            </div>
            <button type="submit" disabled={busy} className="self-end rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white hover:bg-accentdark disabled:opacity-50">
              Add
            </button>
          </form>

          {!products ? <Spinner label="Loading products…" /> : (
            <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
              <table className="w-full min-w-[760px]">
                <thead><tr className="border-b border-line"><th className={th}>Product</th><th className={th}>Brand</th><th className={th}>Price</th><th className={th}>Stock</th><th className={th}>Rating</th><th className={th}>Status</th><th className={th}>Actions</th></tr></thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p._id} className="border-b border-line last:border-0">
                      <td className={td}>
                        <span className="flex items-center gap-3">
                          <img src={p.images?.[0] || ""} alt="" className="h-11 w-9 rounded-lg object-cover" />
                          <span className="max-w-[220px] truncate font-medium">{p.name}</span>
                        </span>
                      </td>
                      <td className={td}>{p.brand?.name || "—"}</td>
                      <td className={td}>{formatINR(p.price)}</td>
                      <td className={td}>{(p.sizes || []).reduce((s, x) => s + x.stock, 0)}</td>
                      <td className={td}>{p.ratingAverage} ({p.ratingCount})</td>
                      <td className={td}>{p.isActive ? <span className="font-semibold text-green-700">Live</span> : <span className="text-muted">Hidden</span>}</td>
                      <td className={td}>
                        <span className="flex gap-2">
                          <button onClick={() => setEditingProduct(p)} aria-label={`Edit ${p.name}`} className="rounded-full border border-line p-2 hover:border-ink"><FaEdit /></button>
                          <button
                            onClick={() => act(() => api.delete(`/products/${p._id}`), "Product hidden from storefront")}
                            disabled={busy} aria-label={`Hide ${p.name}`} className="rounded-full border border-line p-2 text-red-600 hover:border-red-300"
                          >
                            <FaTrash />
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "orders" && (
        <section className="mt-8" aria-label="Orders">
          <h2 className="text-lg font-bold">All orders</h2>
          {!orders ? <Spinner label="Loading orders…" /> : (
            <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
              <table className="w-full min-w-[820px]">
                <thead><tr className="border-b border-line"><th className={th}>Order</th><th className={th}>Customer</th><th className={th}>Items</th><th className={th}>Payment</th><th className={th}>Total</th><th className={th}>Status</th></tr></thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o._id} className="border-b border-line last:border-0">
                      <td className={td}>#{String(o._id).slice(-8).toUpperCase()}<br /><span className="text-xs text-muted">{new Date(o.createdAt).toLocaleDateString("en-IN")}</span></td>
                      <td className={td}>{o.user?.email || "—"}</td>
                      <td className={td}>{o.items.length}</td>
                      <td className={td}>{o.paymentMethod} · {o.paymentStatus}</td>
                      <td className={td}>{formatINR(o.total)}</td>
                      <td className={td}>
                        <select
                          aria-label={`Status for order ${String(o._id).slice(-6)}`}
                          value={o.status}
                          onChange={(e) => updateOrderStatus(o._id, e.target.value)}
                          className="rounded-lg border border-line bg-cream px-2 py-1.5 text-sm font-medium outline-none"
                        >
                          {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                          {o.status === "PaymentPending" && <option value="PaymentPending">PaymentPending</option>}
                        </select>
                      </td>
                    </tr>
                  ))}
                  {orders.length === 0 && <tr><td colSpan={6} className={td}>No orders yet.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "users" && (
        <section className="mt-8" aria-label="Users">
          <h2 className="text-lg font-bold">Customers & admins</h2>
          {!users ? <Spinner label="Loading users…" /> : (
            <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
              <table className="w-full min-w-[720px]">
                <thead><tr className="border-b border-line"><th className={th}>User</th><th className={th}>Email</th><th className={th}>Role</th><th className={th}>Status</th><th className={th}>Joined</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u._id} className="border-b border-line last:border-0">
                      <td className={td}>{u.fullName || u.username}</td>
                      <td className={td}>{u.email}</td>
                      <td className={td}>
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role}
                          disabled={String(u._id) === String(user._id) || busy}
                          onChange={(e) => updateUser(u._id, { role: e.target.value })}
                          className="rounded-lg border border-line bg-cream px-2 py-1.5 text-sm outline-none disabled:opacity-50"
                        >
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className={td}>
                        <button
                          disabled={String(u._id) === String(user._id) || busy}
                          onClick={() => updateUser(u._id, { isActive: !u.isActive })}
                          className={`rounded-full px-3 py-1 text-xs font-bold disabled:opacity-50 ${u.isActive ? "bg-sage text-green-800" : "bg-red-50 text-red-600"}`}
                        >
                          {u.isActive ? "Active" : "Deactivated"}
                        </button>
                      </td>
                      <td className={td}>{new Date(u.createdAt).toLocaleDateString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === "coupons" && (
        <section className="mt-8" aria-label="Coupons">
          <h2 className="text-lg font-bold">Coupons</h2>
          <form onSubmit={submitCoupon} className="mt-5 grid gap-4 rounded-2xl border border-line bg-white p-5 shadow-card sm:grid-cols-4">
            <div><label className={labelCls} htmlFor="cp-code">Code</label><input id="cp-code" required value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} className={inputCls} placeholder="WELCOME10" /></div>
            <div><label className={labelCls} htmlFor="cp-type">Type</label><select id="cp-type" value={couponForm.type} onChange={(e) => setCouponForm({ ...couponForm, type: e.target.value })} className={inputCls}><option value="percent">Percent %</option><option value="flat">Flat ₹</option></select></div>
            <div><label className={labelCls} htmlFor="cp-value">Value</label><input id="cp-value" type="number" min="1" required value={couponForm.value} onChange={(e) => setCouponForm({ ...couponForm, value: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="cp-exp">Expires</label><input id="cp-exp" type="date" required value={couponForm.expiresAt} onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="cp-min">Min order ₹</label><input id="cp-min" type="number" min="0" value={couponForm.minOrderAmount} onChange={(e) => setCouponForm({ ...couponForm, minOrderAmount: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="cp-max">Max discount ₹ (percent only)</label><input id="cp-max" type="number" min="0" value={couponForm.maxDiscount} onChange={(e) => setCouponForm({ ...couponForm, maxDiscount: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="cp-limit">Usage limit (0 = unlimited)</label><input id="cp-limit" type="number" min="0" value={couponForm.usageLimit} onChange={(e) => setCouponForm({ ...couponForm, usageLimit: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls} htmlFor="cp-desc">Description</label><input id="cp-desc" value={couponForm.description} onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })} className={inputCls} /></div>
            <div className="sm:col-span-4"><PrimaryButton type="submit" disabled={busy}>Create coupon</PrimaryButton></div>
          </form>

          {!coupons ? <Spinner label="Loading coupons…" /> : (
            <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-white shadow-card">
              <table className="w-full min-w-[720px]">
                <thead><tr className="border-b border-line"><th className={th}>Code</th><th className={th}>Offer</th><th className={th}>Min order</th><th className={th}>Used</th><th className={th}>Expires</th><th className={th}>Active</th><th className={th}></th></tr></thead>
                <tbody>
                  {coupons.map((c) => (
                    <tr key={c._id} className="border-b border-line last:border-0">
                      <td className={td}><span className="font-bold">{c.code}</span><br /><span className="text-xs text-muted">{c.description}</span></td>
                      <td className={td}>{c.type === "percent" ? `${c.value}%` : formatINR(c.value)}{c.maxDiscount > 0 ? ` (max ${formatINR(c.maxDiscount)})` : ""}</td>
                      <td className={td}>{formatINR(c.minOrderAmount)}</td>
                      <td className={td}>{c.usedCount}{c.usageLimit > 0 ? ` / ${c.usageLimit}` : ""}</td>
                      <td className={td}>{new Date(c.expiresAt).toLocaleDateString("en-IN")}</td>
                      <td className={td}>{c.isActive ? "Yes" : "No"}</td>
                      <td className={td}>
                        <button
                          onClick={() => act(() => api.delete(`/coupons/${c._id}`), "Coupon deactivated")}
                          disabled={busy} className="inline-flex items-center gap-1 text-sm font-semibold text-red-600 hover:underline"
                        >
                          <FaTrash /> Deactivate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
