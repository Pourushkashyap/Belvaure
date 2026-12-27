import { Order } from "../model/Order.js";
import { restockOrder } from "./stock.service.js";

export const paymentExpiryMs = () =>
  Math.max(1, Number(process.env.PAYMENT_EXPIRY_MINUTES || 30)) * 60 * 1000;

const isStale = (order, now = Date.now()) =>
  order.status === "PaymentPending" &&
  order.paymentStatus !== "paid" &&
  now - new Date(order.createdAt).getTime() > paymentExpiryMs();

/** Expire one stale payment-pending order: cancel + release reserved stock. */
export async function expireOrderIfStale(order, now = Date.now()) {
  if (!isStale(order, now)) return false;
  order.status = "Cancelled";
  order.statusHistory.push({
    status: "Cancelled",
    note: "Online payment not completed within the time limit — reserved stock released",
    at: new Date(),
  });
  await order.save();
  await restockOrder(order);
  return true;
}

/** Sweep all stale payment-pending orders. Returns how many were expired. */
export async function sweepExpiredPaymentOrders(now = Date.now()) {
  const cutoff = new Date(now - paymentExpiryMs());
  const stale = await Order.find({
    status: "PaymentPending",
    paymentStatus: { $in: ["pending", "failed"] },
    createdAt: { $lt: cutoff },
  });
  let expired = 0;
  for (const order of stale) {
    if (await expireOrderIfStale(order, now)) expired++;
  }
  return expired;
}

let timer = null;
export function startPaymentExpirySweep(intervalMs = 5 * 60 * 1000) {
  if (timer) return timer;
  timer = setInterval(() => {
    sweepExpiredPaymentOrders()
      .then((n) => { if (n > 0) console.log(`Payment expiry sweep released stock for ${n} order(s)`); })
      .catch((err) => console.error("Payment expiry sweep failed:", err.message));
  }, intervalMs);
  timer.unref?.();
  return timer;
}

export function stopPaymentExpirySweep() {
  if (timer) clearInterval(timer);
  timer = null;
}
