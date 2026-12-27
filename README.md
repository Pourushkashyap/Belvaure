# Balvaure — Fashion E-Commerce Platform

A complete, production-oriented fashion e-commerce application: React storefront + Express/MongoDB API,
with authentication, products, cart, wishlist, checkout, Razorpay payments, reviews, coupons and an
admin dashboard.

## Architecture

```
Balvaure/            React 18 + Vite storefront (this repo's frontend)
  src/pages/         Home, Shop (category/search), ProductDetail, Auth, Cart,
                     Wishlist, Checkout, Account, Admin, Static (policies/contact), 404
  src/components/    Header, Footer, ProductCard (Card), shared UI primitives
  src/context/       Auth (httpOnly-cookie session), Shop (cart/wishlist, guest -> account sync), Toast
  src/lib/           api (axios + transparent refresh), payments (Razorpay), formatting
Backendsrc/          Express 4 API
  src/models|model/  User, Product, Category, Brand, Cart, Wishlist, Address, Order, Review, Coupon, Subscriber, ContactMessage
  src/controllers/   auth, product, cart, address, order, payment, review, admin, support
  src/routes/        /users /products /categories /brands /cart /wishlist /addresses /orders /payments /reviews /coupons /admin /support
  src/services/      tokens (refresh rotation), pricing/coupons, Razorpay, Cloudinary, mail
  src/middleware/    JWT auth + admin guard, zod validation, upload, error handling
  src/validators/    zod schemas per request type
  src/scripts/seed.js  catalogue + coupons + admin seed (idempotent)
```

## Quick start (local)

Prerequisites: Node 18+, a MongoDB connection string (e.g. Atlas).

```bash
# 1) Backend
cd Backendsrc
cp .env.example .env        # fill in REAL secrets (see Environment below)
npm install
npm run seed                # creates categories, brands, 25 demo products, coupons, admin
npm run dev                 # API on http://localhost:4000

# 2) Frontend (second terminal)
cd Balvaure
npm install
npm run dev                 # http://localhost:5173  (Vite proxies /api -> :4000)
```

Open http://localhost:5173 — browse, register, add to bag (guests sync to your account on login),
checkout with **Cash on Delivery**, or leave Razorpay coupons `WELCOME10` / `FLAT200` at checkout.

> **Admin login:** the email/password from `SEED_ADMIN_*` in your `.env`
> (defaults `admin@balvaure.com` / `Admin@123` — **change immediately**). Admin UI lives at `/admin`.

## Environment variables (Backendsrc/.env)

See `Backendsrc/.env.example` for the full annotated list. Required: `PORT`, `MONGODB_URI`,
`ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` (+ expiries), `CORS_ORIGIN`/`FRONTEND_URL`.
Optional integrations (features degrade gracefully with a clear 503 until configured):

- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` — online payments
- `CLOUDINARY_*` — product image uploads (URL images work without it)
- `SMTP_*`, `MAIL_FROM` — password-reset emails (without SMTP, non-production returns a dev reset link)

## Scripts

| Folder | Command | Purpose |
|---|---|---|
| Backendsrc | `npm run dev` | nodemon API server |
| Backendsrc | `npm start` | production API server |
| Backendsrc | `npm run seed` | seed catalogue/coupons/admin |
| Backendsrc | `npm test` | API integration tests (Vitest + Supertest + in-memory Mongo) |
| Balvaure | `npm run dev` | Vite dev server |
| Balvaure | `npm run build` | production build (`dist/`) |
| Balvaure | `npm run lint` | ESLint |
| Balvaure | `npm test` | component tests (Vitest + RTL + jsdom) |

## Key features

- **Auth:** bcrypt passwords, httpOnly access/refresh cookies, refresh-token rotation (hashed at rest,
  single-use), role-based access (`user`/`admin`), password reset/change, strict input validation (zod).
- **Catalogue:** search by name/brand/category/tags, filters (brand, price, size, colour), sorting,
  pagination, suggestions, related products, trending/new/bestseller flags.
- **Commerce:** server-persisted cart & wishlist with per-size stock validation, address book,
  coupons (percent/flat, caps, expiry, min-order, single-use-per-customer), order snapshots,
  stock reservation/restore on cancel, order tracking timeline.
- **Payments:** server-created Razorpay orders + HMAC signature verification + webhook handling.
  The frontend never marks an order paid itself. Without Razorpay keys the API returns
  `503 PAYMENT_NOT_CONFIGURED` and checkout falls back to Cash on Delivery — nothing is faked.
- **Reviews:** only customers whose order was **Delivered** can review; ratings recompute automatically.
- **Admin:** revenue/orders/low-stock overview with charts, product CRUD (+ Cloudinary uploads),
  order status management, user role/status management, coupon management.
- **Security:** helmet, rate limiting (global + stricter on auth), credentialed CORS allow-list,
  centralized JSON error handling, secrets only in `.env` (git-ignored).

## API summary (base `/api/v1`)

Auth: `POST /users/register|login|logout|refresh|forgot-password|reset-password|change-password`,
`GET/PATCH /users/me` · Products: `GET /products`, `GET /products/suggestions`,
`GET /products/:id`, `GET /products/:id/related`, admin `POST/PUT/DELETE /products`,
`POST /products/upload-images` · `GET|POST|PUT|DELETE /categories|brands` (writes admin) ·
Cart: `GET /cart`, `POST /cart/items`, `PATCH/DELETE /cart/items/:id`, `DELETE /cart`,
`POST /cart/items/:id/move-to-wishlist` · Wishlist: `GET /wishlist`, `POST /wishlist/items`,
`DELETE /wishlist/items/:productId`, `POST /wishlist/items/:productId/move-to-cart` ·
Addresses: CRUD `/addresses` · Orders: `POST /orders`, `GET /orders/mine`,
`GET /orders/:id`, `GET /orders/:id/track`, `POST /orders/:id/cancel`,
admin `GET /orders/admin`, `PATCH /orders/:id/status` · Payments:
`POST /payments/create-order`, `POST /payments/verify`, `POST /payments/webhook` ·
Reviews: `GET|POST /reviews/product/:id`, `PUT|DELETE /reviews/:id` ·
Coupons: `GET /coupons`, `POST /coupons/validate`, admin CRUD ·
Admin: `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/:id` ·
Support: `POST /support/newsletter`, `POST /support/contact` · `GET /health`

## Deployment

1. Provision MongoDB (Atlas free tier works). Set production secrets in the host's env — **never commit `.env`**.
2. Backend: `npm ci && npm run seed` (once), then `npm start` behind a process manager (PM2/systemd) or a container; set `NODE_ENV=production` so cookies become `Secure`.
3. Frontend: `npm ci && npm run build`, serve `dist/` statically (Nginx/Netlify/Vercel). Ensure `/api` reaches the backend (same-origin proxy or absolute `VITE_API_BASE` — default assumes the Vite-style `/api` proxy).
4. Point `CORS_ORIGIN`/`FRONTEND_URL` at your domains and restart the API.

## ⚠️ Security note on history

Previous commits contained a committed `.env` and `node_modules/`. Both are now untracked and
git-ignored, **but the old secret values remain in git history — rotate the MongoDB user password
and both JWT secrets before going live.**

## Progress report

See `DEVELOPMENT_PROGRESS.md` for the session-by-session status, test results and known limitations.
