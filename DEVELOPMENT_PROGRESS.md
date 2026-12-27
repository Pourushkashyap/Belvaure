# Balvaure — Development Progress

_Last updated: 2026-12-27 (session 2: UI/UX audit) — status: **audited in a real browser, bugs fixed, re-verified**_

## Completed this session

### Backend (Backendsrc)
- Fixed all pre-existing auth bugs: missing `await` on password check, JWT middleware
  (`_id` claim, missing `await`, `Bearer` stripping, select typo), CORS `redientials` typo,
  logout clearing the wrong field, register leaking the password hash, no error middleware.
- Auth: register/login/logout, **refresh-token rotation** (hashed at rest, single-use, `jti`),
  `/users/me`, profile edit, change-password (revokes sessions), forgot/reset password
  (hashed, 15-min tokens; SMTP if configured, dev-only link otherwise in non-production).
- Models: User (+roles), Product (per-size stock, ratings, flags), Category, Brand, Cart,
  Wishlist, Address, Order (item/address snapshots, status history), Review, Coupon,
  Subscriber, ContactMessage.
- APIs: products (search/filter/sort/paginate/suggestions/related + admin CRUD + image upload),
  categories/brands CRUD, cart, wishlist, addresses, orders (+cancel/track/admin status),
  payments (Razorpay create/verify/webhook), reviews (Delivered-only eligibility), coupons
  (validate + admin CRUD), admin stats/users, support (newsletter/contact), health check.
- Security: helmet, rate limits (global + auth), zod validation on all writes, httpOnly cookies,
  centralized JSON errors, no secrets logged. Cloudinary + Razorpay + SMTP are env-gated and
  return clear 503s when unconfigured — COD checkout works without any of them.

### Frontend (Balvaure)
- Full redesign: light design system (#F8F7F3 cream, beige/sage/mist, ink text, Playfair + Inter).
- Pages: Home (hero carousel, categories, trending/new/bestsellers, fandom capsule, perks),
  Shop (category + search, brand/price/size/colour filters, sort, pagination, mobile filter drawer),
  Product detail (gallery, sizes/colours, qty, pincode checker, specs, reviews, related, recently viewed),
  Auth (login/register/forgot/reset, visibility toggle, strength meter), Cart (qty/size editing,
  move-to-wishlist, price breakdown), Wishlist, Checkout (addresses CRUD, coupons, COD + Razorpay modal),
  Account (profile, addresses, orders with tracking timeline + pay-now/cancel, security),
  Admin (overview charts/stats, product CRUD + uploads, orders, users, coupons), policy/contact/newsletter
  pages, 404. All routes verified; no placeholder pages or dead buttons remain.
- Guests keep cart/wishlist on-device; on login they are merged into the server-side cart/wishlist.
- Removed unused deps (MUI, Emotion, FontAwesome, Bootstrap, Framer Motion) and the broken
  card2 import casing issue.

### Cleanup & docs
- Root `.gitignore`; `node_modules/` (2,641 files) and `Backendsrc/.env` removed from the git index
  (still present locally, ignored). Tracked files: 2,698 → 57.
- `Backendsrc/.env.example`, root `README.md` (architecture, quick start, env vars, API summary,
  deployment), frontend README updated.

## Test results (actually run)

| Suite | Command | Result |
|---|---|---|
| Backend API (Vitest + Supertest + in-memory Mongo) | `cd Backendsrc && npm test` | **15/15 passed** — auth (incl. wrong-password regression + refresh rotation reuse), products/search/filter, cart stock validation, wishlist, address, coupon single-use, COD order + stock/cart effects, delivered-only review + rating recompute, Razorpay 503-when-unconfigured, HMAC verify accept/reject, admin-only stats |
| Frontend components (Vitest + RTL + jsdom) | `cd Balvaure && npm test` | **4/4 passed** — ProductCard rendering, pricing/discount, detail link, out-of-stock, quick-add |
| Frontend lint | `npm run lint` | 0 errors (8 fast-refresh warnings) |
| Frontend production build | `npm run build` | ✅ passes (code-split Admin/Account/Checkout chunks) |
| Live full-stack smoke | API (in-memory Mongo, seeded product) + Vite dev | ✅ `GET /api/health`, `GET /api/v1/products` direct **and via Vite proxy** returned the seeded product; homepage + SPA fallback served 200 |

One real bug was found by the tests and fixed mid-session: refresh tokens issued within the same
second were byte-identical, so rotation did not revoke the old token — fixed with a `jti` claim.

## Remaining / limitations (need user config, not code)

1. **Rotate secrets**: the old `.env` values remain in git history. Set new MongoDB password +
   JWT secrets in `Backendsrc/.env` before deploying.
2. **Atlas unreachable from the dev sandbox** (DNS `querySrv ENOTFOUND`), so tests/seed-smoke used
   in-memory Mongo. On your machine: `cd Backendsrc && npm run seed` against your `.env` works the same.
3. **Razorpay**: add test keys (`RAZORPAY_KEY_ID/SECRET`, webhook secret + webhook URL
   `/api/v1/payments/webhook`) to go live; until then online payment returns a clear 503 and COD is used.
4. **Cloudinary**: add keys for file uploads; URL-based images work today.
5. **SMTP**: add credentials for real reset emails; dev reset links work without it (non-production only).
6. **E2E browser tests (Playwright) not run** — no browser harness in this environment; coverage is
   API integration tests + component tests + live curl smoke through the real dev proxy. Recommended next step.
7. Payment-pending orders hold reserved stock until cancelled/paid (no expiry job yet);
   email notifications for order placement are the natural follow-up once SMTP is set.
8. Seed catalogue images are Unsplash URLs; replace with your own Cloudinary assets via Admin → Products.

## Session 2 — Final UI/UX audit (real Chrome via puppeteer-core)

Method: headless Chrome (system install) at 320/375/430/768/1024/1440px over 16 routes
(96 loads) with overflow/console/network capture + screenshots, then a full click-through
journey (register→wrong-password→login→browse/sort/search→wishlist→cart qty→checkout
address+coupon→COD order→cancel→admin create-product→admin mark-delivered→review), plus a
33-check API security script. Screenshots/logs were kept outside the repo; temp scripts deleted.

### Bugs found & fixed
1. **Rate limiter locked out real users** — 30/15min applied to *all* `/users/*` (incl. the
   `/users/me` probe fired on every page load) and 300/15min globally. Browsing exhausted both
   (429 cascade broke the storefront). Fixed: strict limiter now covers only credential POSTs;
   global raised to 1500/15min. Verified: full audit + journey now pass with zero 429s.
2. **Cart/wishlist lost after page reload (logged-in)** — StrictMode's double session probe
   re-ran the sync effect; a cancellation guard discarded the first load and a `syncedFor`
   guard skipped the second. Fixed sync logic in `StoreContext` (results always applied).
   Verified in browser (bag survives reload).
3. **API cache headers** — Express ETags produced `304`s for cart/session JSON (cross-user
   replay risk on shared browsers). Fixed: `Cache-Control: no-store` + etag disabled on the API.
4. **320px Shop overflow** — Filters+sort toolbar exceeded viewport (scrollW 362–369 at 320px).
   Fixed with flex-wrap + capped sort width. Re-tested: no overflow at any width.
5. **Hero text collided with baked-in banner text** in the legacy carousel images. Fixed with a
   frosted content panel. Header "HOME & LIVING" also no longer wraps (nowrap + shrinkable search).
6. **Two dead seed images (404)** — Kids category/product and a serum image replaced with
   HTTP-verified Unsplash URLs.
7. **Cancelled orders could be revived by admin status edits** — transition guard added (400).
8. **Guest `/users/me` probes** generated 401+refresh spam — probe now returns `200 {user:null}`
   for guests; protected routes unchanged (still 401). Multi-size/colour filters now filter
   server-side (totals/pagination consistent), and the Shop error state no longer also claims
   "No products found".

### Results after fixes
- Responsive: **96/96 loads no-overflow** at 320/375/430/768/1024/1440 across 16 routes.
- Browser journey: **22/23 checks pass** (sole “failure” = console entry for the deliberate
  wrong-password test). Backend suite 15/15, frontend 4/4, lint 0 errors, build ✅.
- Security script: **33/33** (after correcting one check to the stock<=validation boundary):
  unauth 401s, non-admin 403s, stock add/update 400s, duplicate-order block, forged payment
  signature 400, unconfigured Razorpay 503, refresh-token reuse 401, reset-token single-use,
  cancelled-order guard. No secrets in tracked files; `.env` untracked + git-ignored.

### Still external (unchanged)
Rotate previously committed secrets; Atlas unreachable from sandbox (DNS SRV) — DB verification
used a real local mongod (mongodb-memory-server); Razorpay/Cloudinary/SMTP keys absent from
`.env`, so live payment test was not possible (HMAC verified in unit tests instead).

## Session 3 — Production deployment readiness

Verified with the real entrypoint (`NODE_ENV=production`, local MongoDB):
health 200 + DB status, login cookies `Secure; SameSite=None`, CORS allow-list
(unknown origins unreflected), boot fails fast naming missing env vars,
graceful SIGTERM shutdown (close + idle-connection drain + Mongo disconnect,
exit 0 — verified via in-process dispatch; Windows can't deliver SIGTERM
cross-process). Git history scan (counts only): `.env` entered history in
commit `3386ea7`; currently untracked/ignored — rotation still required.

### Changes made
- **Payment-expiry sweep** (`services/orderExpiry.service.js`, shared
  `stock.service.js`): every 5 min cancels stale `PaymentPending` orders and
  releases stock; `create-order` also expires on touch. Covered by a new
  integration test (stock restored exactly).
- **Cookies:** production uses `SameSite=None; Secure` (required for
  Vercel↔Render cross-site credentialed fetch); dev stays `Lax`.
- **CORS:** production never reflects arbitrary origins (allow-list from
  `CORS_ORIGIN`, fallback `FRONTEND_URL`); `trust proxy` set for Render;
  health endpoint now reports real DB connectivity (503 when down).
- **Frontend:** `VITE_API_URL` build-time API origin (verified embedded in
  the production bundle); `Balvaure/vercel.json` SPA rewrite added.
- **Deploy config:** root `render.yaml` blueprint (health check, env list with
  secrets as dashboard-entered), `engines.node >=18` in both packages.
- **Startup:** env validation (names only, no values), production warnings for
  unconfigured Razorpay/Cloudinary/SMTP, prod error logging without stacks.
- **`PRODUCTION_DEPLOYMENT.md`** — full runbook + post-deploy checklist.

### Test results
Backend **17/17**, frontend **4/4**, lint 0 errors, both build modes pass.
Not tested (needs user accounts): live Atlas from Render, real Razorpay
payment/webhook, Cloudinary upload, SMTP delivery. Nothing was deployed.

## How to run

```bash
cd Backendsrc && cp .env.example .env   # fill secrets
npm install && npm run seed && npm run dev     # :4000
cd ../Balvaure && npm install && npm run dev   # :5173
```
