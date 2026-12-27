import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { FaBoxOpen, FaMapMarkerAlt, FaUser, FaLock, FaSignOutAlt, FaCreditCard } from "react-icons/fa";
import { api, apiErrorMessage } from "../lib/api.js";
import { payForOrder } from "../lib/payments.js";
import { useAuth, useToast } from "../context/StoreContext.jsx";
import { EmptyState, PrimaryButton, inputCls, labelCls } from "../components/ui.jsx";
import { formatINR } from "../lib/format.js";

const TABS = [
  { id: "profile", label: "Profile", icon: FaUser },
  { id: "addresses", label: "Addresses", icon: FaMapMarkerAlt },
  { id: "orders", label: "My Orders", icon: FaBoxOpen },
  { id: "security", label: "Security", icon: FaLock },
];

const STATUS_STEPS = ["Placed", "Processing", "Shipped", "OutForDelivery", "Delivered"];

function OrderCard({ order, user, onChanged }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const stepIndex = STATUS_STEPS.indexOf(order.status);
  const cancellable = ["Placed", "Processing", "PaymentPending"].includes(order.status);
  const canPay = order.paymentMethod === "razorpay" && order.paymentStatus === "pending" && order.status === "PaymentPending";

  const cancel = async () => {
    setBusy(true);
    try {
      await api.post(`/orders/${order._id}/cancel`, { reason: "Cancelled by customer" });
      toast.success("Order cancelled");
      onChanged();
    } catch (err) { toast.error(apiErrorMessage(err)); }
    finally { setBusy(false); }
  };

  const payNow = async () => {
    setBusy(true);
    try {
      const result = await payForOrder(order, user);
      if (result.paid) toast.success("Payment successful!");
      else toast.error("Payment not completed — you can retry from here.");
      onChanged(result.order);
    } catch (err) {
      if (err.response?.data?.code === "PAYMENT_NOT_CONFIGURED") {
        toast.error("Online payments are not configured on the server yet. Please cancel and reorder with Cash on Delivery.");
      } else {
        toast.error(apiErrorMessage(err, "Payment could not be completed"));
      }
    } finally { setBusy(false); }
  };

  return (
    <article className="rounded-2xl border border-line bg-white p-5 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold">Order #{String(order._id).slice(-8).toUpperCase()}</p>
          <p className="text-xs text-muted">
            {new Date(order.createdAt).toLocaleString("en-IN")} · {order.items.length} item(s) · {formatINR(order.total)}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${
          order.status === "Delivered" ? "bg-sage text-green-800"
          : order.status === "Cancelled" ? "bg-red-50 text-red-600"
          : order.status === "PaymentPending" ? "bg-amber-50 text-amber-700"
          : "bg-mist text-ink"
        }`}>
          {order.status === "PaymentPending" ? "Awaiting payment" : order.status}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span>Payment: {order.paymentMethod === "cod" ? "Cash on Delivery" : "Online"} ({order.paymentStatus})</span>
        <span>Deliver to: {order.address?.city} — {order.address?.pincode}</span>
      </div>

      {stepIndex >= 0 && order.status !== "Cancelled" && (
        <ol className="mt-5 flex items-center" aria-label={`Order status: ${order.status}`}>
          {STATUS_STEPS.map((s, i) => (
            <li key={s} className="flex flex-1 items-center last:flex-none">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                i <= stepIndex ? "bg-ink text-white" : "bg-beige text-muted"
              }`}>
                {i + 1}
              </span>
              {i < STATUS_STEPS.length - 1 && (
                <span className={`mx-1 h-0.5 flex-1 ${i < stepIndex ? "bg-ink" : "bg-beige"}`} />
              )}
            </li>
          ))}
        </ol>
      )}
      {stepIndex >= 0 && order.status !== "Cancelled" && (
        <p className="mt-1.5 text-xs text-muted">Current stage: <span className="font-semibold text-ink">{order.status}</span></p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setOpen((v) => !v)} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-ink">
          {open ? "Hide details" : "View details"}
        </button>
        {canPay && (
          <button onClick={payNow} disabled={busy} className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white hover:bg-accentdark disabled:opacity-50">
            <FaCreditCard /> {busy ? "Processing…" : "Pay now"}
          </button>
        )}
        {cancellable && (
          <button onClick={cancel} disabled={busy} className="rounded-full border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">
            Cancel order
          </button>
        )}
        {order.status === "Delivered" && (
          <Link to={`/product/${order.items[0]?.product || ""}`} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:border-ink">
            Review product
          </Link>
        )}
      </div>

      {open && (
        <div className="mt-5 border-t border-line pt-4">
          <ul className="space-y-3">
            {order.items.map((item, i) => (
              <li key={i} className="flex items-center gap-3">
                <img src={item.image || ""} alt="" className="h-14 w-11 rounded-lg object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-sm font-medium">{item.name}</span>
                  <span className="block text-xs text-muted">{item.brand} · Size {item.size || "—"} · Qty {item.quantity}</span>
                </span>
                <span className="text-sm font-semibold">{formatINR(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatINR(order.subtotal)}</dd></div>
            {order.discount > 0 && <div className="flex justify-between"><dt className="text-muted">Discount {order.couponCode && `(${order.couponCode})`}</dt><dd className="text-green-700">− {formatINR(order.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{order.shipping === 0 ? "FREE" : formatINR(order.shipping)}</dd></div>
            <div className="flex justify-between font-bold"><dt>Total</dt><dd>{formatINR(order.total)}</dd></div>
          </dl>
          <p className="mt-3 text-sm text-muted">
            Ship to: {order.address.fullName}, {order.address.addressLine}, {order.address.city}, {order.address.state} — {order.address.pincode}
          </p>
          {order.statusHistory?.length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-bold">Tracking history</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-muted">
                {order.statusHistory.map((h, i) => (
                  <li key={i}>
                    <span className="font-semibold text-ink">{h.status}</span> — {new Date(h.at).toLocaleString("en-IN")}
                    {h.note ? ` · ${h.note}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function Account() {
  const { user, authLoading, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const [tab, setTab] = useState(TABS.some((t) => t.id === tabParam) ? tabParam : "profile");

  const [profile, setProfile] = useState({ fullName: "", username: "", phone: "" });
  const [addresses, setAddresses] = useState(null);
  const [orders, setOrders] = useState(null);
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "" });
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    const [addrRes, orderRes] = await Promise.allSettled([api.get("/addresses"), api.get("/orders/mine")]);
    if (addrRes.status === "fulfilled") setAddresses(addrRes.value.data.data.addresses);
    if (orderRes.status === "fulfilled") setOrders(orderRes.value.data.data.orders);
  };

  useEffect(() => {
    if (user) {
      setProfile({ fullName: user.fullName || "", username: user.username || "", phone: user.phone || "" });
      loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  if (authLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
        <div className="skeleton h-10 w-56 rounded" />
        <div className="skeleton mt-8 h-64 rounded-3xl" />
      </main>
    );
  }
  if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent("/account")}`} replace />;

  const saveProfile = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.patch("/users/me", profile);
      setUser(res.data.data.user);
      toast.success("Profile updated");
    } catch (err) { toast.error(apiErrorMessage(err)); }
    finally { setBusy(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (pw.newPassword.length < 8) { toast.error("New password must be at least 8 characters"); return; }
    setBusy(true);
    try {
      await api.post("/users/change-password", pw);
      toast.success("Password changed — please sign in again");
      navigate("/login");
    } catch (err) { toast.error(apiErrorMessage(err)); }
    finally { setBusy(false); }
  };

  const deleteAddress = async (id) => {
    try {
      await api.delete(`/addresses/${id}`);
      toast.success("Address deleted");
      loadAll();
    } catch (err) { toast.error(apiErrorMessage(err)); }
  };

  const refreshOrder = (updated) => {
    if (updated) setOrders((prev) => (prev || []).map((o) => (o._id === updated._id ? updated : o)));
    else loadAll();
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
      <h1 className="font-display text-3xl font-bold">My Account</h1>
      <p className="mt-1 text-sm text-muted">{user.email} · Member since {new Date(user.createdAt).toLocaleDateString("en-IN")}</p>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="rounded-2xl border border-line bg-white p-3 shadow-card" aria-label="Account sections">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition ${tab === id ? "bg-ink text-white" : "hover:bg-cream"}`}
            >
              <Icon /> {label}
            </button>
          ))}
          <Link to="/wishlist" className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold hover:bg-cream">
            <FaBoxOpen className="rotate-180" /> Wishlist
          </Link>
          {user.role === "admin" && (
            <Link to="/admin" className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold hover:bg-cream">
              <FaLock /> Admin Dashboard
            </Link>
          )}
          <button
            onClick={async () => { await logout(); navigate("/"); }}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
          >
            <FaSignOutAlt /> Logout
          </button>
        </aside>

        <section>
          {tab === "profile" && (
            <form onSubmit={saveProfile} className="max-w-xl rounded-2xl border border-line bg-white p-6 shadow-card">
              <h2 className="text-lg font-bold">Profile information</h2>
              <div className="mt-5 space-y-4">
                <div>
                  <label className={labelCls} htmlFor="acc-fullname">Full name</label>
                  <input id="acc-fullname" value={profile.fullName} onChange={(e) => setProfile({ ...profile, fullName: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls} htmlFor="acc-username">Username</label>
                  <input id="acc-username" value={profile.username} onChange={(e) => setProfile({ ...profile, username: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls} htmlFor="acc-phone">Phone</label>
                  <input id="acc-phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className={inputCls} placeholder="9876543210" />
                </div>
                <div>
                  <label className={labelCls} htmlFor="acc-email">Email</label>
                  <input id="acc-email" value={user.email} disabled className={`${inputCls} bg-cream text-muted`} />
                </div>
              </div>
              <PrimaryButton type="submit" disabled={busy} className="mt-6">
                {busy ? "Saving…" : "Save changes"}
              </PrimaryButton>
            </form>
          )}

          {tab === "addresses" && (
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">Saved addresses</h2>
                <Link to="/checkout" className="text-sm font-semibold text-accentdark hover:underline">
                  Manage at checkout
                </Link>
              </div>
              {addresses === null ? (
                <div className="skeleton mt-5 h-40 rounded-2xl" />
              ) : addresses.length === 0 ? (
                <EmptyState
                  icon="⌂"
                  title="No addresses yet"
                  message="Add a delivery address during checkout — it will be saved here for next time."
                  action={<Link to="/checkout" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white">Go to checkout</Link>}
                />
              ) : (
                <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                  {addresses.map((a) => (
                    <li key={a._id} className="rounded-2xl border border-line bg-white p-5 shadow-card">
                      <p className="font-bold">{a.fullName} {a.isDefault && <span className="ml-1 rounded-full bg-sage px-2 py-0.5 text-[11px] font-bold text-green-800">DEFAULT</span>}</p>
                      <p className="mt-1 text-sm text-muted">{a.addressLine}<br />{a.city}, {a.state} — {a.pincode}<br />{a.phone}</p>
                      <button onClick={() => deleteAddress(a._id)} className="mt-3 text-sm font-semibold text-red-600 hover:underline">
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === "orders" && (
            <div>
              <h2 className="text-lg font-bold">My orders</h2>
              {orders === null ? (
                <div className="skeleton mt-5 h-48 rounded-2xl" />
              ) : orders.length === 0 ? (
                <EmptyState
                  icon="▤"
                  title="No orders yet"
                  message="When you place an order, its live status and tracking history will appear here."
                  action={<Link to="/search" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white">Start shopping</Link>}
                />
              ) : (
                <div className="mt-5 space-y-4">
                  {orders.map((o) => <OrderCard key={o._id} order={o} user={user} onChanged={refreshOrder} />)}
                </div>
              )}
            </div>
          )}

          {tab === "security" && (
            <form onSubmit={changePassword} className="max-w-xl rounded-2xl border border-line bg-white p-6 shadow-card">
              <h2 className="text-lg font-bold">Change password</h2>
              <div className="mt-5 space-y-4">
                <div>
                  <label className={labelCls} htmlFor="pw-current">Current password</label>
                  <input id="pw-current" type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} className={inputCls} autoComplete="current-password" />
                </div>
                <div>
                  <label className={labelCls} htmlFor="pw-new">New password</label>
                  <input id="pw-new" type="password" required value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} className={inputCls} autoComplete="new-password" />
                </div>
              </div>
              <p className="mt-3 text-xs text-muted">For your security you will be signed out after changing your password.</p>
              <PrimaryButton type="submit" disabled={busy} className="mt-5">
                {busy ? "Changing…" : "Change password"}
              </PrimaryButton>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
