# Balvaure — Production Deployment Guide

Target topology: **Frontend on Vercel** (`Balvaure/`, Vite static build) ·
**Backend on Render** (`Backendsrc/`, Express) · **MongoDB Atlas** · optional
**Razorpay**, **Cloudinary**, **SMTP**. Nothing in this guide invents credentials —
values marked “you provide” must come from your own accounts.

> ⚠️ **Before deploying — rotate secrets.** `Backendsrc/.env` was committed in git
> history (commit `3386ea7`, still reachable in history). The current file is
> untracked and git-ignored, but the old MongoDB password and JWT secrets must be
> treated as compromised: change the Atlas DB user password and generate fresh
> JWT secrets. Never commit `.env` again (root `.gitignore` already excludes it).

---

## 1. Required environment variables

### Backend — Render service env (see also `Backendsrc/.env.example` and `render.yaml`)

| Variable | Required | Notes |
|---|---|---|
| `NODE_ENV` | **Yes** | Set `production` (enables Secure+`SameSite=None` cookies, strict CORS, config warnings). The server refuses to boot in production without a CORS allow-list. |
| `PORT` | On Render | Render injects it; the app reads `process.env.PORT`. |
| `MONGODB_URI` | **Yes** | Atlas connection string (Section 2). Boot fails fast if missing. |
| `DB_NAME` | No | Defaults to `balvaure` (appended when the URI has no database path). |
| `ACCESS_TOKEN_SECRET` | **Yes** | Long random string (≥32 chars). Boot fails if missing. |
| `ACCESS_TOKEN_EXPIRE` | No | Default `15m`. |
| `REFRESH_TOKEN_SECRET` | **Yes** | Different long random string. Boot fails if missing. |
| `REFRESH_TOKEN_EXPIRY` | No | Default `7d`. Refresh tokens rotate on every use and are stored hashed. |
| `CORS_ORIGIN` | **Yes (prod)** | Exact Vercel origin, e.g. `https://balvaure.vercel.app` (comma-separate multiples). Boot fails in production if both this and `FRONTEND_URL` are unset. |
| `FRONTEND_URL` | Fallback | Used for CORS fallback and password-reset links. |
| `PAYMENT_EXPIRY_MINUTES` | No | Unpaid online orders expire after this (default 30) and release stock. |
| `TRUST_PROXY` | No | Default trusts 1 proxy hop (correct on Render). Set `false` only if not behind a proxy. |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Optional | Section 5. Without them online payment returns `503 PAYMENT_NOT_CONFIGURED`; COD works. |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Optional | Section 6. Without them uploads return 503; image URLs still work. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `MAIL_FROM` | Optional | Section 7. Without SMTP, password-reset emails are not sent (dev-only links are returned when `NODE_ENV != production`). |
| `SEED_ADMIN_*` | Seed only | Used once by `npm run seed`; change the seeded admin password immediately after first login. |

### Frontend — Vercel env (`Balvaure/`)

| Variable | Required | Notes |
|---|---|---|
| `VITE_API_URL` | **Yes on Vercel** | Public backend origin, e.g. `https://balvaure-api.onrender.com` (no trailing path). Baked in at **build time** — changing it requires a redeploy. Unset = relative `/api/v1` (local Vite proxy only). |

No other frontend env vars exist; all API calls go through `src/lib/api.js`.

## 2. MongoDB Atlas configuration

1. Create a cluster (free M0 is fine), a database user, and allow network access
   from Render… Atlas IP allow-list: use `0.0.0.0/0` for simplicity on the free
   tier, or Render's outbound IPs if you prefer (note: Render's egress IPs can
   change; `0.0.0.0/0` + strong credentials is the common pragmatic choice).
2. Connection string format: `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/`
   — the app appends `DB_NAME` (`balvaure`) when no database is in the path.
3. **Rotate the password that was in the committed `.env`** (see warning above) and
   update Render env accordingly.
4. Seed once (from your machine, with the new URI in `Backendsrc/.env`):
   `cd Backendsrc && npm run seed` → categories, brands, 25 products, coupons
   (`WELCOME10`, `FLAT200`), and the admin user from `SEED_ADMIN_*`.
5. The API health endpoint (`GET /api/health`) verifies DB connectivity and
   returns 503 when disconnected — use it as Render's health check.

> Note: from the sandbox where this was developed, Atlas DNS (SRV) was
> unreachable, so all verification used a local MongoDB. On Render/Atlas this is
> a non-issue, but confirm step 5 right after deployment (checklist below).

## 3. CORS & cookies (production behaviour)

- **CORS:** production only reflects origins listed in `CORS_ORIGIN`
  (fallback: `FRONTEND_URL`). Unknown origins receive no
  `Access-Control-Allow-Origin` header. `credentials: true` is always on.
- **Cookies:** in production, auth cookies are `HttpOnly; Secure; SameSite=None`
  — required because Vercel and Render are different sites (Lax cookies are not
  sent on cross-site POST fetches). The CORS allow-list is the CSRF defence;
  never widen `CORS_ORIGIN` to `*`.
- **Refresh tokens:** 7-day, `httpOnly` cookie, SHA-256-hashed at rest,
  **rotated on every use** (old token is single-use; reuse → 401). The frontend
  axios interceptor transparently refreshes once on 401 and replays the request.
  Changing/resetting the password revokes the stored refresh token.

## 4. Deployment steps

### Backend → Render
1. Push the repo (without `.env` — already git-ignored) to GitHub.
2. Render dashboard → **New → Blueprint** (uses `render.yaml` at repo root) or a
   manual Web Service: root directory `Backendsrc`, build `npm install`,
   start `npm start`, health check `/api/health`, Node **22.22.0** (pinned by
   `Backendsrc/.node-version` + `engines >=22.0.0 <23.0.0` — required: the JWT
   dependency chain crashes on Node 26 via the removed `SlowBuffer` API).
3. Set env vars from Section 1 (secrets via the dashboard; `sync: false` in the
   blueprint means you type them there, never in git).
4. Deploy, then run the post-deployment checklist (Section 8).
   - The server validates required env at boot and exits with the missing
     variable *names* if any are absent — check deploy logs if it crash-loops.
   - Graceful shutdown on SIGTERM is implemented (stops the payment-expiry
     sweep, closes HTTP server — including idle keep-alive sockets — and
     disconnects MongoDB). Verified locally.

### Frontend → Vercel
1. Vercel dashboard → import the repo; set **Root Directory = `Balvaure`**
   (framework Vite is auto-detected; `vercel.json` adds the SPA rewrite so
   client routes like `/shop/men` resolve on refresh).
2. Environment variable: `VITE_API_URL=https://<your-render-service>.onrender.com`
   (exactly the public backend origin).
3. Deploy. To change the API URL later, update the env var and redeploy
   (bundle-time substitution).
4. Custom domain later? Point it at Vercel, then update Render's
   `CORS_ORIGIN`/`FRONTEND_URL` to that origin and redeploy both.

### Payment-expiry background job
No external scheduler needed: the API process runs an in-process sweep every
5 minutes expiring `PaymentPending` orders older than
`PAYMENT_EXPIRY_MINUTES` (default 30), releasing reserved stock and writing a
`Cancelled` history entry. Creating a payment for an expired order also
expires it immediately and refuses payment. Cash-on-Delivery orders are
unaffected. (On Render's free tier the process sleeps when idle — sweeps resume
on wake; expiry is evaluated from `createdAt`, so nothing is lost, just delayed.)

## 5. Razorpay configuration

1. Create a Razorpay account, enable test mode, copy **Key ID / Key Secret**
   (test keys start with `rzp_test_…`).
2. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` on Render.
3. Webhooks: in Razorpay Dashboard → Settings → Webhooks add
   `https://<your-render-service>.onrender.com/api/v1/payments/webhook`,
   set a webhook secret as `RAZORPAY_WEBHOOK_SECRET`, and subscribe at least to
   `payment.captured` and `payment.failed`. The endpoint verifies the
   `x-razorpay-signature` HMAC over the **raw** request body (the app captures
   it) and is idempotent — duplicate deliveries are safe.
4. How payments flow: order created server-side (`PaymentPending`, stock
   reserved) → `POST /payments/create-order` creates the Razorpay order for the
   **server-computed** total → browser opens Razorpay checkout → success
   callback posts to `POST /payments/verify`, which re-verifies the HMAC
   signature server-side before marking the order paid. The frontend alone can
   never mark an order paid. A forged signature returns 400 and marks the
   attempt failed. If a capture arrives via webhook *after* expiry released the
   stock, the order is flagged for manual refund in its history.
5. Without keys, online payment cleanly returns `503 PAYMENT_NOT_CONFIGURED`
   and checkout offers Cash on Delivery — nothing is simulated.

## 6. Cloudinary configuration

1. Create a Cloudinary account; copy cloud name, API key and secret
   (Dashboard → Settings → API Keys).
2. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   on Render.
3. Admin → Products → *Upload images* then stores files in the
   `balvaure/products` folder and returns HTTPS URLs. Validation (images only,
   ≤5 MB, ≤6 files) happens server-side. Without keys the endpoint returns
   `503 IMAGE_STORAGE_NOT_CONFIGURED` and the admin form's URL field is the
   fallback (the seeded catalogue uses such URLs).

## 7. SMTP configuration

Set `SMTP_HOST`, `SMTP_PORT` (587 STARTTLS / 465 SSL), `SMTP_USER`, `SMTP_PASS`
(app password), `MAIL_FROM` on Render for password-reset emails.
Behaviour without SMTP: forgot-password still responds identically (no account
enumeration); in non-production a dev reset link is returned for testing, in
production no email is sent (logged as a config warning at boot). Test by
requesting a reset for the admin account after configuring.

## 8. Post-deployment testing checklist

- [ ] `GET https://<api>/api/health` → 200 with `"db":"connected"`.
- [ ] Open the Vercel site: products/categories load (proves `VITE_API_URL` + CORS).
- [ ] Register a new account → lands on `/account`; header shows the username.
- [ ] Wrong password → visible error; correct password → success.
- [ ] Reload the page while logged in → still logged in; bag contents persist.
- [ ] Add to bag (choose size), change quantity in Bag, move item to Wishlist.
- [ ] Checkout: add address, apply `WELCOME10`, place a **COD** order → confirmation.
- [ ] My Account → order shows Placed; cancel it → Cancelled (stock restored).
- [ ] Admin login → `/admin` stats render; create a test product; it appears in the shop.
- [ ] Admin updates a test order through statuses to Delivered → customer can review it.
- [ ] Razorpay (if configured): place an online order in test mode with a test
      card/UPI → order becomes paid; check the webhook fires in Razorpay dashboard.
- [ ] Leave an online order unpaid > `PAYMENT_EXPIRY_MINUTES` → it auto-cancels
      and stock returns (visible in Admin → Products stock).
- [ ] DevTools → Application → Cookies: session cookies show `Secure`,
      `SameSite=None`, `HttpOnly`; `SameSite=None` without `Secure` must never appear.
- [ ] Network tab: no 401/429 storms on normal browsing (429 only after extreme abuse).

## 9. Verified during preparation (not assumed)

- Backend tests **17/17** (incl. payment-expiry sweep + stock release, upload-not-configured 503, refresh rotation, wrong-password regression) and frontend **4/4**; lint 0 errors; production builds pass with and without `VITE_API_URL` (absolute API base confirmed embedded).
- Real entrypoint booted with `NODE_ENV=production`: health 200 with DB connected, login sets `Secure; SameSite=None` cookies, allowed CORS origin reflected, unknown origin not reflected, graceful SIGTERM shutdown exits 0 (verified via in-process signal dispatch; Windows cannot deliver SIGTERM to another process, Linux/Render can).
- Production boot **fails fast** (exit 1, names only) when `CORS_ORIGIN`/`FRONTEND_URL` are missing.
- Security headers via helmet; rate limits: global 1500/15 min/IP, credential endpoints 30/15 min (`trust proxy` set for Render); API JSON is `no-store` (no ETag cache replay); errors log message-only in production.
- Git: `.env` is untracked/ignored today but exists in history from commit `3386ea7` — rotate those credentials (Section 0 warning). No other secret patterns found in tracked source.
- Not tested here (needs your accounts): live Atlas connectivity from Render, a real Razorpay test payment + webhook delivery, Cloudinary upload, SMTP delivery.
