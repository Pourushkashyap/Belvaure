# Balvaure Backend — Deployment Requirements (Render)

Node.js/Express API in `Backendsrc/`. The **canonical dependency files are
`package.json` (declared ranges) and `package-lock.json` (exact resolved
versions)** — install with `npm ci`. `requirements.txt` in this folder is a
human-readable reference only (it is **not** a pip file; this is not Python).

## Runtime

| Requirement | Value |
|---|---|
| Node.js | `>=22.0.0 <23.0.0` (`engines` in package.json) + `.node-version` pins **22.22.0**; **22.22.0** pinned on Render via `render.yaml` (`NODE_VERSION=22.22.0`) — required because `buffer-equal-constant-time@1.0.1` (via `jsonwebtoken → jws → jwa`) reads `SlowBuffer.prototype` at load time, which crashes on Node 26 (`SlowBuffer` removed). Verified on Node **v22.22.0** |
| npm | Any npm 10/11 (verified **11.12.1**); lockfile is `lockfileVersion` 3 |
| Module system | ESM (`"type": "module"`) |
| Database | MongoDB via Mongoose (Atlas in production) |

## Dependencies (exact versions resolved in `package-lock.json`)

Runtime (`dependencies`):

| Package | Exact | Declared | Used for |
|---|---|---|---|
| express | 4.21.2 | ^4.21.2 | HTTP framework (`src/app.js`, routes) |
| mongoose | 8.9.3 | ^8.9.3 | MongoDB ODM (models/controllers) |
| bcrypt | 5.1.1 | ^5.1.1 | Password hashing (`src/model/User.js`) |
| jsonwebtoken | 9.0.2 | ^9.0.2 | Access/refresh tokens |
| cookie-parser | 1.4.7 | ^1.4.7 | Auth cookies |
| cors | 2.8.5 | ^2.8.5 | CORS allow-list |
| dotenv | 16.4.7 | ^16.4.7 | Env loading |
| helmet | 9.0.0 | ^9.0.0 | Security headers |
| express-rate-limit | 8.7.6 | ^8.7.6 | Rate limiting (global + auth) |
| zod | 4.6.7 | ^4.6.7 | Request validation (`src/validators/`) |
| multer | 2.5.0 | ^2.5.0 | Image uploads (memory storage, ≤5 MB) |
| cloudinary | 2.12.1 | ^2.12.1 | Product image storage |
| razorpay | 2.9.9 | ^2.9.9 | Payment orders |
| nodemailer | 11.4.0 | ^11.4.0 | Password-reset email |
| nodemon | 3.1.9 | ^3.1.9 | Dev only (`npm run dev`); not needed by `npm start` |

Test-only (`devDependencies`):

| Package | Exact | Declared | Used for |
|---|---|---|---|
| vitest | 5.1.2 | ^5.1.2 | Test runner |
| supertest | 7.3.2 | ^7.3.2 | HTTP integration tests |
| mongodb-memory-server | 12.1.0 | ^12.1.0 | In-memory MongoDB for tests |

Transitive dependencies are pinned by `package-lock.json` and installed
automatically by `npm ci` — do not edit the lockfile by hand.

## Commands (verified against `package.json` scripts)

```bash
npm ci            # clean, reproducible install from lockfile (Render build command among installs)
# (no build step — Node runs the ESM source directly)
npm start         # production entry: node src/index.js   (Render start command)
npm run dev       # local dev with nodemon: nodemon src/index.js
npm run seed      # one-time catalogue/admin seed: node src/scripts/seed.js
npm test          # vitest run (API integration tests, in-memory MongoDB)
```

Health check: `GET /api/health` (200 only when MongoDB is connected) — already
set as Render's `healthCheckPath` in `render.yaml`.

## Environment variables (Render service env — names/descriptions only)

Required (server refuses to boot without them): `MONGODB_URI`,
`ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, and in production also
`CORS_ORIGIN` (or `FRONTEND_URL`). Full annotated list: `.env.example`.
Optional integrations (features return clear 503s until set): `RAZORPAY_KEY_ID`,
`RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `CLOUDINARY_CLOUD_NAME`,
`CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`. Tunables: `NODE_ENV=production`,
`PORT` (injected by Render), `DB_NAME`, `ACCESS_TOKEN_EXPIRE`,
`REFRESH_TOKEN_EXPIRY`, `PAYMENT_EXPIRY_MINUTES` (default 30),
`TRUST_PROXY` (default trusts 1 proxy hop). **Never commit real values.**

## Render configuration (already codified in repo-root `render.yaml`)

- Runtime: Node 22.22.0 (via `.node-version` + `NODE_VERSION`) · Root directory: `Backendsrc`
- Build: `npm install` (equivalently `npm ci`) · Start: `npm start`
- Health check: `/api/health`
- Secrets are entered in the Render dashboard (`sync: false` in the blueprint)

## Verification performed

- Import audit of every source/test file vs `package.json`: **no missing
  dependencies**; the only declared package with no import is `nodemon`
  (used as the `dev` script CLI — intentional).
- `npm ci --dry-run`: lockfile consistent → exit 0. Full `npm ci`: exit 0
  (clean install from lockfile; required stopping the locally running backend
  dev server first because it held native files locked).
- `npm test`: **17/17 passed** on the clean-installed tree.
- No versions were upgraded or removed for this document.
