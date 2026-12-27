import { useState } from "react";
import { Link } from "react-router-dom";
import { FaInstagram, FaFacebookF, FaTwitter, FaYoutube } from "react-icons/fa";
import { api, apiErrorMessage } from "../lib/api.js";
import { useToast } from "../context/StoreContext.jsx";

const cols = [
  {
    title: "Need Help",
    links: [
      ["Contact Us", "/contact"],
      ["Track Order", "/account?tab=orders"],
      ["Returns & Refunds", "/returns"],
      ["FAQs", "/faq"],
      ["My Account", "/account"],
    ],
  },
  {
    title: "Company",
    links: [
      ["About Us", "/about"],
      ["Shipping Policy", "/shipping"],
      ["Privacy Policy", "/privacy"],
      ["Terms & Conditions", "/terms"],
    ],
  },
  {
    title: "Shop",
    links: [
      ["Men", "/shop/men"],
      ["Women", "/shop/women"],
      ["Kids", "/shop/kids"],
      ["Home & Living", "/shop/home-and-living"],
      ["Beauty", "/shop/beauty"],
      ["Studio", "/shop/studio"],
    ],
  },
];

export default function Footer() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const subscribe = async (e) => {
    e.preventDefault();
    if (!email.includes("@")) { toast.error("Please enter a valid email"); return; }
    setSubmitting(true);
    try {
      await api.post("/support/newsletter", { email });
      toast.success("Subscribed! Welcome to the Balvaure list.");
      setEmail("");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Could not subscribe right now"));
    } finally { setSubmitting(false); }
  };

  return (
    <footer className="mt-20 border-t border-line bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 lg:grid-cols-5 lg:px-8">
        <div className="lg:col-span-2">
          <p className="font-display text-2xl font-bold">Balvaure<span className="text-accent">.</span></p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted">
            Thoughtfully designed fashion and lifestyle essentials, homegrown in India and shipped
            across the country.
          </p>
          <form onSubmit={subscribe} className="mt-5">
            <label htmlFor="newsletter-email" className="text-sm font-semibold">Get 10% off your first order</label>
            <div className="mt-2 flex gap-2">
              <input
                id="newsletter-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                className="w-full rounded-full border border-line bg-cream px-4 py-2.5 text-sm outline-none focus:border-accent focus:bg-white"
              />
              <button
                type="submit"
                disabled={submitting}
                className="shrink-0 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-accentdark disabled:opacity-50"
              >
                {submitting ? "…" : "Subscribe"}
              </button>
            </div>
          </form>
          <div className="mt-5 flex gap-3">
            {[
              [FaInstagram, "Instagram"],
              [FaFacebookF, "Facebook"],
              [FaTwitter, "Twitter / X"],
              [FaYoutube, "YouTube"],
            ].map(([Icon, label]) => (
              <a
                key={label}
                href="https://www.instagram.com"
                target="_blank"
                rel="noreferrer"
                aria-label={`Balvaure on ${label}`}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-line text-ink transition hover:border-accent hover:text-accentdark"
              >
                <Icon />
              </a>
            ))}
          </div>
        </div>

        {cols.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="text-sm font-bold uppercase tracking-wider">{col.title}</h3>
            <ul className="mt-4 space-y-2.5">
              {col.links.map(([label, href]) => (
                <li key={label}>
                  <Link to={href} className="text-sm text-muted transition hover:text-accentdark">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-muted sm:flex-row lg:px-8">
          <p>© {new Date().getFullYear()} Balvaure. All rights reserved.</p>
          <p>Cash on Delivery · Secure UPI/Card payments · Easy returns</p>
        </div>
      </div>
    </footer>
  );
}
