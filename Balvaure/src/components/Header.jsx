import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { FaUser, FaRegHeart, FaShoppingBag, FaSearch, FaBars, FaTimes } from "react-icons/fa";
import { useAuth, useShop } from "../context/StoreContext.jsx";
import { api } from "../lib/api.js";

const CATEGORIES = [
  { name: "Men", slug: "men" },
  { name: "Women", slug: "women" },
  { name: "Kids", slug: "kids" },
  { name: "Home & Living", slug: "home-and-living" },
  { name: "Beauty", slug: "beauty" },
  { name: "Studio", slug: "studio" },
];

export default function Header() {
  const { user, logout } = useAuth();
  const { cartCount, wishlist } = useShop();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const navigate = useNavigate();
  const searchRef = useRef(null);

  useEffect(() => {
    if (query.trim().length < 2) { setSuggestions([]); return; }
    const t = setTimeout(async () => {
      try {
        const res = await api.get("/products/suggestions", { params: { q: query.trim() } });
        setSuggestions(res.data.data.suggestions || []);
      } catch { setSuggestions([]); }
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const handler = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowSuggestions(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const submitSearch = (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setShowSuggestions(false);
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const pickSuggestion = (s) => {
    setShowSuggestions(false);
    setQuery("");
    if (s.type === "product") navigate(`/product/${s.slug}`);
    else if (s.type === "brand") navigate(`/search?brand=${s.slug}`);
    else navigate(`/shop/${s.slug}`);
  };

  const navCls = ({ isActive }) =>
    `whitespace-nowrap text-[13px] font-semibold uppercase tracking-wider transition hover:text-accentdark ${
      isActive ? "text-accentdark" : "text-ink"
    }`;

  return (
    <header className="sticky top-0 z-50">
      <div className="bg-ink px-4 py-2 text-center text-[12px] font-medium text-white">
        Free shipping on orders over ₹999 · Easy 15-day returns · Extra 10% off first order with WELCOME10
      </div>
      <div className="border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center gap-3 px-4 sm:gap-6 lg:px-8">
          <button
            className="text-xl lg:hidden"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <FaTimes /> : <FaBars />}
          </button>

          <Link to="/" className="font-display text-[26px] font-bold tracking-tight text-ink" aria-label="Balvaure home">
            Balvaure<span className="text-accent">.</span>
          </Link>

          <nav className="ml-2 hidden items-center gap-6 lg:flex" aria-label="Categories">
            {CATEGORIES.map((c) => (
              <NavLink key={c.slug} to={`/shop/${c.slug}`} className={navCls}>{c.name}</NavLink>
            ))}
          </nav>

          <div className="relative ml-auto hidden w-full min-w-0 max-w-md md:block" ref={searchRef}>
            <form onSubmit={submitSearch} role="search">
              <FaSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); setShowSuggestions(true); }}
                onFocus={() => setShowSuggestions(true)}
                placeholder="Search products, brands and more"
                aria-label="Search products"
                className="w-full rounded-full border border-line bg-cream py-2.5 pl-11 pr-4 text-sm outline-none transition focus:border-accent focus:bg-white focus:ring-2 focus:ring-accent/20"
              />
            </form>
            {showSuggestions && suggestions.length > 0 && (
              <ul className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-line bg-white shadow-soft">
                {suggestions.map((s, i) => (
                  <li key={`${s.type}-${i}`}>
                    <button
                      type="button"
                      onClick={() => pickSuggestion(s)}
                      className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-cream"
                    >
                      <span>{s.label}</span>
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">{s.type}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="relative ml-auto flex items-center gap-4 sm:gap-5 md:ml-0">
            <div>
              <button
                className="flex flex-col items-center gap-0.5 text-ink"
                onClick={() => (user ? setAccountOpen((v) => !v) : navigate("/login"))}
                aria-haspopup={user ? "menu" : undefined}
                aria-expanded={accountOpen}
              >
                <FaUser className="text-lg" />
                <span className="hidden text-[11px] font-medium sm:block">
                  {user ? user.username : "Login"}
                </span>
              </button>
              {user && accountOpen && (
                <div className="absolute right-0 top-full z-50 mt-3 w-[300px] max-w-[calc(100vw-24px)] rounded-2xl border border-line bg-white p-2 shadow-soft" role="menu">
                  <p className="min-w-0 px-3 pb-1 pt-2 text-sm text-muted">
                    Signed in as
                    <span className="block min-w-0 font-semibold text-ink [overflow-wrap:anywhere] [word-break:break-word]">
                      {user.email}
                    </span>
                  </p>
                  <Link to="/account" onClick={() => setAccountOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-cream">My Account</Link>
                  <Link to="/account?tab=orders" onClick={() => setAccountOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-cream">My Orders</Link>
                  {user.role === "admin" && (
                    <Link to="/admin" onClick={() => setAccountOpen(false)} className="block rounded-lg px-3 py-2 text-sm hover:bg-cream">Admin Dashboard</Link>
                  )}
                  <button
                    onClick={async () => { setAccountOpen(false); await logout(); navigate("/"); }}
                    className="block w-full rounded-lg px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>

            <Link to="/wishlist" className="relative flex flex-col items-center gap-0.5 text-ink" aria-label="Wishlist">
              <FaRegHeart className="text-lg" />
              <span className="hidden text-[11px] font-medium sm:block">Wishlist</span>
              {wishlist.length > 0 && (
                <span className="absolute -right-2 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-white">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link to="/bag" className="relative flex flex-col items-center gap-0.5 text-ink" aria-label="Shopping bag">
              <FaShoppingBag className="text-lg" />
              <span className="hidden text-[11px] font-medium sm:block">Bag</span>
              {cartCount > 0 && (
                <span className="absolute -right-2 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>

        <form onSubmit={submitSearch} className="px-4 pb-3 md:hidden" role="search">
          <div className="relative">
            <FaSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, brands and more"
              aria-label="Search products"
              className="w-full rounded-full border border-line bg-cream py-2.5 pl-11 pr-4 text-sm outline-none focus:border-accent"
            />
          </div>
        </form>

        {menuOpen && (
          <nav className="border-t border-line bg-white px-4 py-3 lg:hidden" aria-label="Mobile categories">
            {CATEGORIES.map((c) => (
              <Link
                key={c.slug}
                to={`/shop/${c.slug}`}
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-3 py-3 text-sm font-semibold uppercase tracking-wide hover:bg-cream"
              >
                {c.name}
              </Link>
            ))}
            <Link to={user ? "/account" : "/login"} onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-3 text-sm font-semibold uppercase tracking-wide hover:bg-cream">
              {user ? "My Account" : "Login / Sign Up"}
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
