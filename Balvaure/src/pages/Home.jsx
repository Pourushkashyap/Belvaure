import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaTruck, FaUndo, FaShieldAlt, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { api } from "../lib/api.js";
import { useAuth } from "../context/StoreContext.jsx";
import ProductCard from "../components/Card.jsx";
import { ProductGridSkeleton, Spinner } from "../components/ui.jsx";

import hero1 from "../assets/crousel1.jpg";
import hero2 from "../assets/crousel2.jpg";
import hero3 from "../assets/crousel3.jpg";
import hero4 from "../assets/crousel4.jpg";
import fandomImg from "../assets/sectionimg1.jpg";
import dummyFallback from "../assets/tshirt1.jpg";

const HEROES = [
  { src: hero1, title: "New Season, New You", sub: "Effortless staples in soft neutrals — up to 40% off", cta: "/shop/men", label: "Shop Men" },
  { src: hero2, title: "The Autumn Edit", sub: "Layer-ready knits, coats and dresses", cta: "/shop/women", label: "Shop Women" },
  { src: hero3, title: "Everyday Icons", sub: "T-shirts, shirts and denim you will live in", cta: "/shop/men", label: "Explore Best sellers" },
  { src: hero4, title: "Home, Warmly Styled", sub: "Calm corners with Casa Living decor", cta: "/shop/home-and-living", label: "Shop Home & Living" },
];

function Hero() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % HEROES.length), 5000);
    return () => clearInterval(t);
  }, []);
  const hero = HEROES[index];
  return (
    <section className="relative overflow-hidden" aria-label="Featured collections">
      <img key={index} src={hero.src} alt="" className="h-[420px] w-full object-cover sm:h-[520px]" />
      <div className="absolute inset-0 bg-gradient-to-r from-cream/70 via-cream/30 to-transparent" />
      <div className="absolute inset-0 flex items-center">
        <div className="mx-auto w-full max-w-7xl px-4 lg:px-8">
          <div className="max-w-xl rounded-3xl bg-cream/85 p-6 shadow-soft backdrop-blur-sm sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-accentdark">Balvaure · New Collection</p>
            <h1 className="mt-3 font-display text-4xl font-bold leading-tight sm:text-6xl">{hero.title}</h1>
            <p className="mt-3 text-base text-ink/80 sm:text-lg">{hero.sub}</p>
            <Link
              to={hero.cta}
              className="mt-6 inline-block rounded-full bg-ink px-8 py-3.5 text-sm font-semibold text-white transition hover:bg-accentdark"
            >
              {hero.label}
            </Link>
          </div>
        </div>
      </div>
      <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 gap-2">
        {HEROES.map((_, i) => (
          <button
            key={i}
            onClick={() => setIndex(i)}
            aria-label={`Show slide ${i + 1}`}
            className={`h-2.5 rounded-full transition-all ${i === index ? "w-8 bg-ink" : "w-2.5 bg-white/70"}`}
          />
        ))}
      </div>
      <button
        onClick={() => setIndex((index - 1 + HEROES.length) % HEROES.length)}
        aria-label="Previous slide"
        className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 shadow-card sm:flex"
      >
        <FaChevronLeft />
      </button>
      <button
        onClick={() => setIndex((index + 1) % HEROES.length)}
        aria-label="Next slide"
        className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 shadow-card sm:flex"
      >
        <FaChevronRight />
      </button>
    </section>
  );
}

function ProductRow({ title, flag, linkLabel, linkTo }) {
  const [products, setProducts] = useState(null);
  useEffect(() => {
    api
      .get("/products", { params: { flag, limit: 10, sort: "popularity" } })
      .then((r) => setProducts(r.data.data.products))
      .catch(() => setProducts([]));
  }, [flag]);
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 lg:px-8">
      <div className="flex items-end justify-between">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">{title}</h2>
        <Link to={linkTo} className="text-sm font-semibold text-accentdark hover:underline">
          {linkLabel} →
        </Link>
      </div>
      <div className="mt-6">
        {products === null ? (
          <ProductGridSkeleton count={4} />
        ) : products.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line bg-white px-4 py-10 text-center text-sm text-muted">
            No products here yet — check back soon.
          </p>
        ) : (
          <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:px-0">
            {products.map((p) => (
              <div key={p._id} className="w-[240px] shrink-0 sm:w-[280px]">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default function Home() {
  // Guest-only promo: driven by the validated session state from AuthContext
  // (set from /users/me, login and register; cleared on logout). While the
  // session probe is in flight we render nothing, so logged-in users never
  // see a flash of the banner on refresh.
  const { user, authLoading } = useAuth();
  const showSignupPromo = !authLoading && !user;
  const [categories, setCategories] = useState(null);

  useEffect(() => {
    api.get("/categories").then((r) => setCategories(r.data.data.items)).catch(() => setCategories([]));
  }, []);

  return (
    <main>
      <Hero />

      <section className="border-b border-line bg-white">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-6 sm:grid-cols-3 lg:px-8">
          {[
            [FaTruck, "Free shipping over ₹999", "Fast, tracked delivery across India"],
            [FaUndo, "15-day easy returns", "No-questions-asked returns & exchanges"],
            [FaShieldAlt, "Secure payments", "UPI, cards or Cash on Delivery"],
          ].map(([Icon, title, sub]) => (
            <div key={title} className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-beige text-accentdark">
                <Icon />
              </span>
              <div>
                <p className="text-sm font-bold">{title}</p>
                <p className="text-xs text-muted">{sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 lg:px-8">
        <h2 className="text-center font-display text-2xl font-bold sm:text-3xl">Shop by Category</h2>
        <p className="mt-2 text-center text-sm text-muted">Start with a category — everything updates live from our catalogue.</p>
        {categories === null ? (
          <div className="mt-8"><Spinner label="Loading categories…" /></div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => (
              <Link key={c._id} to={`/shop/${c.slug}`} className="group overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                <img
                  src={c.image || dummyFallback}
                  alt={c.name}
                  loading="lazy"
                  onError={(e) => { if (!e.currentTarget.src.includes("tshirt1")) e.currentTarget.src = dummyFallback; }}
                  className="aspect-[4/5] w-full bg-beige object-cover object-center transition duration-500 group-hover:scale-105"
                />
                <p className="px-3 py-3 text-center text-sm font-semibold">{c.name}</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <ProductRow title="Trending Now" flag="isTrending" linkLabel="Shop trending" linkTo="/search?flag=isTrending" />
      <ProductRow title="New Arrivals" flag="isNewArrival" linkLabel="Shop new in" linkTo="/search?flag=isNewArrival" />

      <section className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="grid overflow-hidden rounded-3xl bg-sage sm:grid-cols-2">
          <img src={fandomImg} alt="Balvaure fandom collection" loading="lazy" className="h-64 w-full object-cover sm:h-full" />
          <div className="flex flex-col justify-center p-8 sm:p-12">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-accentdark">Limited capsule</p>
            <h2 className="mt-3 font-display text-3xl font-bold">Shop by Fandom</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/75">
              Graphic tees and statement pieces inspired by the stories you love — NASA, Harry Potter,
              Friends, Star Wars and more, reimagined in the signature Balvaure minimal style.
            </p>
            <Link
              to="/search?q=Graphic"
              className="mt-6 inline-block w-fit rounded-full bg-ink px-7 py-3 text-sm font-semibold text-white transition hover:bg-accentdark"
            >
              Explore the capsule
            </Link>
          </div>
        </div>
      </section>

      <ProductRow title="Best Sellers" flag="isBestseller" linkLabel="Shop best sellers" linkTo="/search?flag=isBestseller" />

      {showSignupPromo && (
        <section className="mx-auto max-w-7xl px-4 pb-4 lg:px-8">
          <div className="rounded-3xl bg-mist px-6 py-10 text-center sm:px-12">
            <h2 className="font-display text-2xl font-bold sm:text-3xl">First order? Take 10% off</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted">
              Use code <span className="font-bold text-ink">WELCOME10</span> at checkout on orders over ₹499.
              Creating an account also unlocks saved addresses, order tracking and reviews.
            </p>
            <Link to="/register" className="mt-6 inline-block rounded-full bg-ink px-8 py-3 text-sm font-semibold text-white transition hover:bg-accentdark">
              Create your account
            </Link>
          </div>
        </section>
      )}
    </main>
  );
}
