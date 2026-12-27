import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { FaCheck, FaMapMarkerAlt, FaMoneyBillWave, FaCreditCard, FaTrash, FaEdit } from "react-icons/fa";
import { api, apiErrorMessage, shippingFor } from "../lib/api.js";
import { payForOrder } from "../lib/payments.js";
import { useAuth, useShop, useToast } from "../context/StoreContext.jsx";
import { EmptyState, PrimaryButton, inputCls, labelCls } from "../components/ui.jsx";
import { formatINR } from "../lib/format.js";

const emptyAddress = {
  fullName: "", phone: "", addressLine: "", city: "", state: "", pincode: "", country: "India", isDefault: false,
};

function AddressForm({ initial, onSubmit, busy, submitLabel }) {
  const [form, setForm] = useState(initial || emptyAddress);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(form); }}
      className="space-y-4 rounded-2xl border border-line bg-cream p-5"
    >
      <div>
        <label className={labelCls} htmlFor={`addr-name-${form._id || "new"}`}>Full name</label>
        <input id={`addr-name-${form._id || "new"}`} required value={form.fullName} onChange={set("fullName")} className={inputCls} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor={`addr-phone-${form._id || "new"}`}>Phone</label>
          <input id={`addr-phone-${form._id || "new"}`} required value={form.phone} onChange={set("phone")} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor={`addr-pin-${form._id || "new"}`}>Pincode</label>
          <input id={`addr-pin-${form._id || "new"}`} required value={form.pincode} onChange={set("pincode")} inputMode="numeric" maxLength={6} className={inputCls} placeholder="110001" />
        </div>
      </div>
      <div>
        <label className={labelCls} htmlFor={`addr-line-${form._id || "new"}`}>Address</label>
        <input id={`addr-line-${form._id || "new"}`} required value={form.addressLine} onChange={set("addressLine")} className={inputCls} placeholder="House no, street, landmark" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor={`addr-city-${form._id || "new"}`}>City</label>
          <input id={`addr-city-${form._id || "new"}`} required value={form.city} onChange={set("city")} className={inputCls} />
        </div>
        <div>
          <label className={labelCls} htmlFor={`addr-state-${form._id || "new"}`}>State</label>
          <input id={`addr-state-${form._id || "new"}`} required value={form.state} onChange={set("state")} className={inputCls} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={Boolean(form.isDefault)} onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))} className="accent-[#9a6b4f]" />
        Make this my default address
      </label>
      <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving…" : submitLabel}</PrimaryButton>
    </form>
  );
}

export default function Checkout() {
  const { user, authLoading } = useAuth();
  const { cartItems, subtotal, clearCart, shopLoading } = useShop();
  const toast = useToast();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState(null);
  const [selectedAddress, setSelectedAddress] = useState("");
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [addressBusy, setAddressBusy] = useState(false);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null); // {code, discount}
  const [couponBusy, setCouponBusy] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [placing, setPlacing] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [paymentNote, setPaymentNote] = useState("");

  const loadAddresses = useCallback(async () => {
    try {
      const res = await api.get("/addresses");
      const list = res.data.data.addresses;
      setAddresses(list);
      if (list.length && !selectedAddress) {
        const def = list.find((a) => a.isDefault) || list[0];
        setSelectedAddress(def._id);
      }
      if (!list.length) setShowAddressForm(true);
    } catch {
      setAddresses([]);
      setShowAddressForm(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAddress]);

  useEffect(() => { if (user) loadAddresses(); }, [user, loadAddresses]);

  if (authLoading || shopLoading) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
        <div className="skeleton h-10 w-56 rounded" />
        <div className="skeleton mt-8 h-72 rounded-3xl" />
      </main>
    );
  }

  if (!user) return <Navigate to={`/login?redirect=${encodeURIComponent("/checkout")}`} replace />;

  if (placedOrder) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 lg:px-8">
        <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-card sm:p-12">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sage text-2xl text-green-800">
            <FaCheck />
          </span>
          <h1 className="mt-5 font-display text-3xl font-bold">
            {placedOrder.paymentStatus === "paid" ? "Payment successful!" : "Order placed!"}
          </h1>
          <p className="mt-2 text-sm text-muted">
            Order ID: <span className="font-semibold text-ink">{String(placedOrder._id).slice(-8).toUpperCase()}</span> · Total:{" "}
            <span className="font-semibold text-ink">{formatINR(placedOrder.total)}</span>
          </p>
          {paymentNote && <p className="mt-3 text-sm text-amber-700">{paymentNote}</p>}
          <p className="mx-auto mt-3 max-w-md text-sm text-muted">
            {placedOrder.paymentMethod === "cod"
              ? "Please keep payment ready when your order arrives. You can track it from My Orders."
              : placedOrder.paymentStatus === "paid"
                ? "Your payment is confirmed and your order is being prepared."
                : "Your order is saved and awaiting payment — you can pay any time from My Orders."}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/account?tab=orders" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-accentdark">
              Track my order
            </Link>
            <Link to="/search" className="rounded-full border border-ink/20 px-6 py-3 text-sm font-semibold hover:border-ink">
              Continue shopping
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!cartItems.length) {
    return (
      <main className="mx-auto max-w-7xl px-4 lg:px-8">
        <EmptyState
          icon="🛍"
          title="Nothing to check out"
          message="Your bag is empty. Add some products before heading to checkout."
          action={<Link to="/search" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white">Start shopping</Link>}
        />
      </main>
    );
  }

  const discount = appliedCoupon?.discount || 0;
  const shipping = shippingFor(subtotal - discount);
  const total = subtotal - discount + shipping;

  const saveAddress = async (form) => {
    setAddressBusy(true);
    try {
      let saved;
      if (editing) {
        const res = await api.put(`/addresses/${editing._id}`, form);
        saved = res.data.data.address;
        toast.success("Address updated");
      } else {
        const res = await api.post("/addresses", form);
        saved = res.data.data.address;
        toast.success("Address added");
      }
      setEditing(null);
      setShowAddressForm(false);
      await loadAddresses();
      setSelectedAddress(saved._id);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not save address"));
    } finally { setAddressBusy(false); }
  };

  const deleteAddress = async (id) => {
    try {
      await api.delete(`/addresses/${id}`);
      toast.success("Address deleted");
      if (selectedAddress === id) setSelectedAddress("");
      await loadAddresses();
    } catch (err) { toast.error(apiErrorMessage(err)); }
  };

  const applyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponBusy(true);
    try {
      const res = await api.post("/coupons/validate", { code: couponInput.trim() });
      setAppliedCoupon({ code: res.data.data.code, discount: res.data.data.discount });
      toast.success(`Coupon applied — you save ${formatINR(res.data.data.discount)}`);
    } catch (err) {
      setAppliedCoupon(null);
      toast.error(apiErrorMessage(err, "Invalid coupon"));
    } finally { setCouponBusy(false); }
  };

  const placeOrder = async () => {
    if (!selectedAddress) { toast.error("Please add and select a delivery address"); return; }
    setPlacing(true);
    setPaymentNote("");
    try {
      const res = await api.post("/orders", {
        addressId: selectedAddress,
        paymentMethod,
        couponCode: appliedCoupon?.code || "",
      });
      const order = res.data.data.order;
      await clearCart();

      if (paymentMethod === "cod") {
        setPlacedOrder(order);
        return;
      }

      // Online payment path
      if (!res.data.data.paymentConfigured) {
        setPlacedOrder(order);
        setPaymentNote(
          "Online payments are not configured on this server yet (Razorpay keys missing), so no payment was taken. Your order is saved as Payment Pending — pay from My Orders once payments are enabled, or cancel it and reorder with Cash on Delivery."
        );
        return;
      }

      try {
        const result = await payForOrder(order, user);
        setPlacedOrder(result.order);
        if (!result.paid) {
          setPaymentNote("Payment was not completed. Your order is saved as Payment Pending — you can retry payment from My Orders.");
        }
      } catch (err) {
        setPlacedOrder(order);
        setPaymentNote(`${apiErrorMessage(err, "Payment could not be completed.")} Your order is saved as Payment Pending.`);
      }
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not place your order"));
    } finally { setPlacing(false); }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
      <h1 className="font-display text-3xl font-bold">Checkout</h1>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section aria-label="Delivery address">
            <h2 className="flex items-center gap-2 text-lg font-bold"><FaMapMarkerAlt className="text-accentdark" /> Delivery Address</h2>
            {addresses === null ? (
              <div className="skeleton mt-4 h-32 rounded-2xl" />
            ) : addresses.length ? (
              <ul className="mt-4 space-y-3">
                {addresses.map((a) => (
                  <li key={a._id}>
                    <label className={`flex cursor-pointer gap-3 rounded-2xl border bg-white p-4 transition ${selectedAddress === a._id ? "border-ink shadow-card" : "border-line"}`}>
                      <input
                        type="radio"
                        name="address"
                        checked={selectedAddress === a._id}
                        onChange={() => setSelectedAddress(a._id)}
                        className="mt-1 accent-[#9a6b4f]"
                      />
                      <span className="flex-1 text-sm">
                        <span className="font-bold">{a.fullName}</span> · {a.phone}
                        {a.isDefault && <span className="ml-2 rounded-full bg-sage px-2 py-0.5 text-[11px] font-bold text-green-800">DEFAULT</span>}
                        <br />
                        <span className="text-muted">{a.addressLine}, {a.city}, {a.state} — {a.pincode}</span>
                      </span>
                      <span className="flex shrink-0 gap-2">
                        <button type="button" aria-label="Edit address" onClick={(e) => { e.preventDefault(); setEditing(a); setShowAddressForm(true); }} className="text-muted hover:text-ink">
                          <FaEdit />
                        </button>
                        <button type="button" aria-label="Delete address" onClick={(e) => { e.preventDefault(); deleteAddress(a._id); }} className="text-muted hover:text-red-600">
                          <FaTrash />
                        </button>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-line bg-white px-4 py-8 text-center text-sm text-muted">
                No saved addresses yet — add one below.
              </p>
            )}

            {!showAddressForm && (
              <button onClick={() => { setEditing(null); setShowAddressForm(true); }} className="mt-4 text-sm font-semibold text-accentdark hover:underline">
                + Add a new address
              </button>
            )}
            {showAddressForm && (
              <div className="mt-4">
                <AddressForm
                  key={editing?._id || "new"}
                  initial={editing || undefined}
                  onSubmit={saveAddress}
                  busy={addressBusy}
                  submitLabel={editing ? "Update address" : "Save address"}
                />
                <button onClick={() => { setShowAddressForm(false); setEditing(null); }} className="mt-3 text-sm font-medium text-muted hover:text-ink">
                  Cancel
                </button>
              </div>
            )}
          </section>

          <section aria-label="Payment method">
            <h2 className="text-lg font-bold">Payment Method</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className={`flex cursor-pointer gap-3 rounded-2xl border bg-white p-4 transition ${paymentMethod === "cod" ? "border-ink shadow-card" : "border-line"}`}>
                <input type="radio" name="payment" checked={paymentMethod === "cod"} onChange={() => setPaymentMethod("cod")} className="mt-1 accent-[#9a6b4f]" />
                <span>
                  <span className="flex items-center gap-2 text-sm font-bold"><FaMoneyBillWave className="text-accentdark" /> Cash on Delivery</span>
                  <span className="mt-1 block text-xs text-muted">Pay at your doorstep when your order arrives.</span>
                </span>
              </label>
              <label className={`flex cursor-pointer gap-3 rounded-2xl border bg-white p-4 transition ${paymentMethod === "razorpay" ? "border-ink shadow-card" : "border-line"}`}>
                <input type="radio" name="payment" checked={paymentMethod === "razorpay"} onChange={() => setPaymentMethod("razorpay")} className="mt-1 accent-[#9a6b4f]" />
                <span>
                  <span className="flex items-center gap-2 text-sm font-bold"><FaCreditCard className="text-accentdark" /> Pay Online</span>
                  <span className="mt-1 block text-xs text-muted">UPI, cards & net-banking via Razorpay (secure).</span>
                </span>
              </label>
            </div>
          </section>
        </div>

        <aside className="rounded-3xl border border-line bg-white p-6 shadow-card lg:sticky lg:top-32" aria-label="Order summary">
          <h2 className="font-bold">Order Summary</h2>
          <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
            {cartItems.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <img src={item.product.images?.[0] || ""} alt="" className="h-14 w-11 rounded-lg object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1 text-sm font-medium">{item.product.name}</span>
                  <span className="block text-xs text-muted">Size {item.size || "Free Size"} · Qty {item.quantity}</span>
                </span>
                <span className="text-sm font-semibold">{formatINR(item.product.price * item.quantity)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-5 border-t border-line pt-5">
            <label className={labelCls} htmlFor="coupon-input">Coupon code</label>
            <div className="flex gap-2">
              <input
                id="coupon-input"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="WELCOME10"
                className={inputCls}
              />
              <button
                onClick={applyCoupon}
                disabled={couponBusy || !couponInput.trim()}
                className="shrink-0 rounded-xl bg-cream px-4 text-sm font-semibold hover:bg-beige disabled:opacity-50"
              >
                {couponBusy ? "…" : "Apply"}
              </button>
            </div>
            {appliedCoupon && (
              <p className="mt-2 flex items-center justify-between text-sm text-green-700">
                <span>{appliedCoupon.code} applied</span>
                <button onClick={() => { setAppliedCoupon(null); setCouponInput(""); }} className="font-semibold hover:underline">Remove</button>
              </p>
            )}
          </div>

          <dl className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatINR(subtotal)}</dd></div>
            {discount > 0 && (
              <div className="flex justify-between"><dt className="text-muted">Coupon discount</dt><dd className="font-semibold text-green-700">− {formatINR(discount)}</dd></div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted">Delivery</dt>
              <dd>{shipping === 0 ? <span className="font-semibold text-green-700">FREE</span> : formatINR(shipping)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-bold">
              <dt>Total</dt><dd>{formatINR(total)}</dd>
            </div>
          </dl>

          <PrimaryButton className="mt-6 w-full" onClick={placeOrder} disabled={placing || !selectedAddress}>
            {placing ? "Placing order…" : paymentMethod === "cod" ? "Place Order" : `Pay ${formatINR(total)}`}
          </PrimaryButton>
          {!selectedAddress && <p className="mt-2 text-center text-xs text-muted">Add a delivery address to continue</p>}
          <button onClick={() => navigate("/bag")} className="mt-3 w-full text-center text-sm font-semibold text-accentdark hover:underline">
            Back to bag
          </button>
        </aside>
      </div>
    </main>
  );
}
