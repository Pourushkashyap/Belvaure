import { api } from "./api.js";

let scriptPromise = null;

export function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve(true);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * Creates a Razorpay payment order server-side and opens the checkout modal.
 * Resolves to { paid: boolean, order } — never trusts the client alone:
 * the server re-verifies the HMAC signature before marking the order paid.
 */
export async function payForOrder(order, user) {
  const createRes = await api.post("/payments/create-order", { orderId: order._id });
  const { razorpayOrderId, amount, currency, keyId } = createRes.data.data;

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) throw new Error("Could not load the Razorpay checkout. Check your connection and retry.");

  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: keyId,
      amount,
      currency,
      order_id: razorpayOrderId,
      name: "Balvaure",
      description: `Order ${String(order._id).slice(-8)}`,
      prefill: {
        name: user?.fullName || user?.username || "",
        email: user?.email || "",
        contact: user?.phone || "",
      },
      theme: { color: "#343B38" },
      handler: async (response) => {
        try {
          const verifyRes = await api.post("/payments/verify", {
            orderId: order._id,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
          });
          resolve({ paid: true, order: verifyRes.data.data.order });
        } catch (err) {
          reject(err);
        }
      },
      modal: {
        ondismiss: () => resolve({ paid: false, order }),
      },
    });
    rzp.on("payment.failed", () => resolve({ paid: false, order }));
    rzp.open();
  });
}
