# Balvaure Frontend

React 18 + Vite + Tailwind storefront. See the repository-root `README.md` for architecture,
environment setup and deployment.

```bash
npm install
npm run dev     # http://localhost:5173 (proxies /api to the backend on :4000)
npm run build   # production build to dist/
npm test        # Vitest + React Testing Library
npm run lint
```

Pages: Home, Shop (category/search with filters), Product details (gallery, sizes, pincode, reviews,
related + recently viewed), Auth (login/register/forgot/reset), Cart, Wishlist, Checkout
(addresses, coupons, COD + Razorpay), Account (profile, addresses, orders/tracking, security),
Admin dashboard, policy/contact pages and a 404 page.
