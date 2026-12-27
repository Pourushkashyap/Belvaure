# Balvaure Frontend — Deployment Requirements (Vercel)

React + Vite storefront in `Balvaure/`. The **canonical dependency files are
`package.json` (declared ranges) and `package-lock.json` (exact resolved
versions)** — install with `npm ci` on Vercel (it does this automatically from
the lockfile).

> Note on previously-listed packages: **Bootstrap and Framer Motion are NOT
> installed and NOT used** in this project (no imports in `src/`; they were
> removed earlier and replaced with Tailwind + a custom hero carousel). Do not
> add them back for deployment.

## Runtime

| Requirement | Value |
|---|---|
| Node.js | `>=18` (`engines` in package.json); verified locally on Node **v22.17.1** (Vercel's default Node 22 is fine) |
| npm | Any npm 10/11 (verified **11.12.1**); lockfile `lockfileVersion` 3 |
| Module system | ESM (`"type": "module"`) |

## Dependencies (exact versions resolved in `package-lock.json`)

Runtime (`dependencies`) — these ship in the production bundle:

| Package | Exact | Declared | Used for |
|---|---|---|---|
| react | 18.3.1 | ^18.3.1 | UI library |
| react-dom | 18.3.1 | ^18.3.1 | ReactDOM renderer (`src/main.jsx`) |
| react-router-dom | 7.1.1 | ^7.1.1 | Routing (all pages) |
| axios | 1.7.9 | ^1.7.9 | API client (`src/lib/api.js`, cookie-based session + refresh interceptor) |
| react-icons | 5.4.0 | ^5.4.0 | Icons throughout components/pages |

Build/test tooling (`devDependencies`) — needed at build time on Vercel:

| Package | Exact | Declared | Used for |
|---|---|---|---|
| vite | 6.4.6 | ^6.0.5 | Dev server + production bundler |
| @vitejs/plugin-react | 4.3.4 | ^4.3.4 | React Fast Refresh / JSX transform |
| tailwindcss | 3.4.17 | ^3.4.17 | Utility CSS (via PostCSS) |
| postcss | 8.5.35 | ^8.4.49 | CSS pipeline config (`postcss.config.js`) |
| autoprefixer | 10.4.20 | ^10.4.20 | Vendor prefixes (`postcss.config.js`) |
| vitest | 5.1.2 | ^5.1.2 | Component tests |
| jsdom | 29.1.1 | ^29.1.1 | Test DOM environment (`vitest.config.js`) |
| @testing-library/react | 16.3.3 | ^16.3.3 | Component tests |
| @testing-library/jest-dom | 8.0.0 | ^8.0.0 | DOM matchers (`src/test-setup.js`) |
| eslint | 9.17.0 | ^9.17.0 | Lint CLI (`npm run lint`) |
| @eslint/js | 9.17.0 | ^9.17.0 | ESLint recommended config |
| eslint-plugin-react | 7.37.3 | ^7.37.2 | React lint rules |
| eslint-plugin-react-hooks | 5.1.0 | ^5.0.0 | Hooks lint rules |
| eslint-plugin-react-refresh | 0.4.16 | ^0.4.16 | Fast-refresh lint rule |
| globals | 15.14.0 | ^15.14.0 | ESLint globals config |
| @types/react | 18.3.18 | ^18.3.18 | Editor IntelliSense only (JS project — not used at build/runtime) |
| @types/react-dom | 18.3.5 | ^18.3.5 | Editor IntelliSense only (JS project) |

Transitive dependencies are pinned by `package-lock.json`.

## Commands (verified against `package.json` scripts)

```bash
npm ci            # clean install from lockfile (Vercel does this automatically)
npm run build     # production build -> dist/   (Vercel build command)
npm run dev       # local dev: vite (proxies /api to http://localhost:4000)
npm run preview   # serve the production build locally
npm run lint      # eslint .
npm test          # vitest run (component tests, jsdom)
```

Build output directory: **`dist`** (Vite default; Vercel auto-detects it).

## Environment variables (Vercel project env — names/descriptions only)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_URL` | **Yes on Vercel** | Public backend origin, e.g. `https://balvaure-api.onrender.com` (no trailing path). Baked into the bundle at **build time** — changing it needs a redeploy. Unset = relative `/api/v1` (local Vite dev proxy only). See `.env.example`. |

No secrets belong in the frontend: auth uses httpOnly cookies set by the
backend, and no API keys are embedded in the client bundle.

## Vercel configuration (already codified in `vercel.json`)

- **Root Directory:** `Balvaure` (the repo root contains both apps)
- **Framework:** Vite (`vercel.json` sets `"framework": "vite"`)
- **SPA rewrites:** `vercel.json` rewrites all paths to `/index.html` so
  React Router routes (`/shop/men`, `/product/:id`, …) resolve on refresh.
- Set `VITE_API_URL` in Vercel → Settings → Environment Variables
  (Production), then deploy. The Render backend's `CORS_ORIGIN` must list
  this Vercel origin exactly.

## Verification performed

- Import audit of `src/` + Vite/Vitest/ESLint/PostCSS/Tailwind configs vs
  `package.json`: **no missing dependencies**. Declared-but-not-imported
  packages are all used indirectly: `postcss`/`autoprefixer` via
  `postcss.config.js`, `eslint` as the `lint` CLI, `jsdom` via
  `vitest.config.js`, `@types/*` are editor-only type packages.
- `npm ci --dry-run`: lockfile consistent → exit 0. A full `npm ci` was **not**
  run on the frontend because a live local Vite dev server held files locked;
  Vercel performs a clean `npm ci` from the same lockfile at deploy time.
- `npm run build`: **passes** (produces `dist/`, code-split chunks).
- `npm test`: **7/7 passed**. `npm run lint`: 0 errors.
- No versions were upgraded or removed for this document.
