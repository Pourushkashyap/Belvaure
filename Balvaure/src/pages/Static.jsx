import { useState } from "react";
import { Link } from "react-router-dom";
import { api, apiErrorMessage } from "../lib/api.js";
import { useToast } from "../context/StoreContext.jsx";
import { PrimaryButton, inputCls, labelCls } from "../components/ui.jsx";

const PAGES = {
  about: {
    title: "About Balvaure",
    body: [
      "Balvaure is a homegrown Indian fashion label crafting everyday essentials with an international sensibility — clean lines, honest fabrics and colours drawn from the world around us.",
      "From oversized tees and tailored coats to skincare and considered homeware, every Balvaure piece is designed in-house, made responsibly with partner makers across India, and built to be worn on repeat.",
      "We believe great design should be accessible: fair prices, transparent sizing, easy returns and friendly support — whether you shop from our website or our app.",
    ],
  },
  faq: {
    title: "Frequently Asked Questions",
    faqs: [
      ["How long does delivery take?", "Orders are dispatched within 24 hours and typically delivered in 3–5 business days depending on your pincode. You can track every order from My Account → My Orders."],
      ["What is your return policy?", "Unworn items with tags can be returned or exchanged within 15 days of delivery, free of charge. Start a return from your order page or contact support."],
      ["Can I pay Cash on Delivery?", "Yes — Cash on Delivery is available across India. We also accept secure online payments via UPI, cards and net-banking."],
      ["How do I know my size?", "Each product page lists available sizes with live stock. Between sizes? We recommend sizing up for a relaxed fit."],
      ["Is shipping really free over ₹999?", "Yes. Orders of ₹999 or more ship free; below that a flat ₹79 delivery fee applies (shown transparently at checkout)."],
      ["How do I use a coupon code?", "Enter your code (for example WELCOME10) in the coupon box at checkout and press Apply. Discounts are validated instantly against your bag."],
    ],
  },
  privacy: {
    title: "Privacy Policy",
    body: [
      "We collect only the information needed to fulfil your orders and improve your experience: contact details, delivery addresses, order history and device/usage data.",
      "Passwords are stored hashed (bcrypt) and payment details are processed by our PCI-compliant payment partner (Razorpay) — we never store full card numbers.",
      "We never sell your personal data. You may request a copy or deletion of your data at any time via the contact page.",
      "This policy may be updated periodically; significant changes will be announced on this page.",
    ],
  },
  terms: {
    title: "Terms & Conditions",
    body: [
      "By using Balvaure you agree to these terms. Product prices, availability and offers may change without notice; the price confirmed at checkout is final.",
      "Orders are confirmed once payment (or Cash on Delivery selection) is complete and stock is reserved. We may cancel orders affected by pricing errors or suspected fraud, with a full refund where applicable.",
      "Product colours may vary slightly by screen. Sizes are indicative — please refer to the size guidance on each product page.",
      "Misuse of coupons or accounts may result in order cancellation or account suspension.",
    ],
  },
  shipping: {
    title: "Shipping Policy",
    body: [
      "Dispatch: within 24 hours (Monday–Saturday, excluding public holidays).",
      "Transit time: 3–5 business days for metro pincodes, 4–7 for the rest of India.",
      "Charges: free on orders ₹999 and above; otherwise a flat ₹79 per order.",
      "Every order is insured in transit and fully trackable from My Account → My Orders.",
    ],
  },
  returns: {
    title: "Returns & Refunds",
    body: [
      "Changed your mind? Return or exchange unworn items with original tags within 15 days of delivery — free doorstep pickup.",
      "Refunds for prepaid orders are processed to the original payment method within 5–7 business days of pickup confirmation. COD orders are refunded via bank transfer/UPI.",
      "For hygiene reasons, opened beauty products and innerwear cannot be returned unless defective.",
      "Defective or wrong items are always replaced or refunded in full — contact support with your order ID.",
    ],
  },
};

function ContactPage() {
  const toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", subject: "Order query", message: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post("/support/contact", form);
      toast.success("Message sent — we reply within 1–2 business days.");
      setForm({ name: "", email: "", subject: "Order query", message: "" });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not send your message"));
    } finally { setBusy(false); }
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-12 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-[1fr_480px]">
        <div>
          <h1 className="font-display text-4xl font-bold">Contact us</h1>
          <p className="mt-4 max-w-lg leading-relaxed text-muted">
            Questions about an order, a return, or sizing? Send us a message and our support team
            will reply within 1–2 business days. For order help, include your order ID.
          </p>
          <div className="mt-8 space-y-4 text-sm">
            <p><span className="font-bold">Email:</span> support@balvaure.com</p>
            <p><span className="font-bold">Hours:</span> Mon–Sat, 10am–7pm IST</p>
            <p><span className="font-bold">Head office:</span> Balvaure Studio, Mumbai, India</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/faq" className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold hover:border-ink">Read FAQs</Link>
            <Link to="/returns" className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold hover:border-ink">Returns policy</Link>
            <Link to="/account?tab=orders" className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold hover:border-ink">Track my order</Link>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-3xl border border-line bg-white p-7 shadow-card">
          <div>
            <label className={labelCls} htmlFor="contact-name">Name</label>
            <input id="contact-name" required value={form.name} onChange={set("name")} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="contact-email">Email</label>
            <input id="contact-email" type="email" required value={form.email} onChange={set("email")} className={inputCls} />
          </div>
          <div>
            <label className={labelCls} htmlFor="contact-subject">Subject</label>
            <select id="contact-subject" value={form.subject} onChange={set("subject")} className={inputCls}>
              <option>Order query</option>
              <option>Return / refund</option>
              <option>Product question</option>
              <option>Wholesale</option>
              <option>Other</option>
            </select>
          </div>
          <div>
            <label className={labelCls} htmlFor="contact-message">Message</label>
            <textarea id="contact-message" required rows={5} value={form.message} onChange={set("message")} className={inputCls} />
          </div>
          <PrimaryButton type="submit" disabled={busy} className="w-full">
            {busy ? "Sending…" : "Send message"}
          </PrimaryButton>
        </form>
      </div>
    </main>
  );
}

export default function StaticPage({ page }) {
  if (page === "contact") return <ContactPage />;
  const content = PAGES[page];
  if (!content) return null;

  return (
    <main className="mx-auto max-w-3xl px-4 py-12 lg:px-8">
      <h1 className="font-display text-4xl font-bold">{content.title}</h1>
      {content.body?.map((para, i) => (
        <p key={i} className="mt-5 leading-relaxed text-ink/80">{para}</p>
      ))}
      {content.faqs && (
        <div className="mt-8 space-y-3">
          {content.faqs.map(([q, a]) => (
            <details key={q} className="rounded-2xl border border-line bg-white p-5 shadow-card">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      )}
      <div className="mt-10 flex flex-wrap gap-3">
        <Link to="/contact" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-accentdark">Contact support</Link>
        <Link to="/search" className="rounded-full border border-line bg-white px-5 py-2.5 text-sm font-semibold hover:border-ink">Continue shopping</Link>
      </div>
    </main>
  );
}

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 lg:px-8">
      <div className="flex flex-col items-center justify-center px-4 py-24 text-center">
        <p className="font-display text-7xl font-bold text-beige">404</p>
        <h1 className="mt-4 font-display text-3xl font-bold">Page not found</h1>
        <p className="mt-2 max-w-sm text-sm text-muted">
          The page you are looking for has moved or no longer exists.
        </p>
        <div className="mt-7 flex gap-3">
          <Link to="/" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-accentdark">Go home</Link>
          <Link to="/search" className="rounded-full border border-ink/20 px-6 py-3 text-sm font-semibold hover:border-ink">Browse products</Link>
        </div>
      </div>
    </main>
  );
}
