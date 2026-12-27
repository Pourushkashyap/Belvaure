import axios from "axios";

// In production the frontend (Vercel) and API (Render) live on different
// domains, so the API origin is injected at build time via VITE_API_URL
// (e.g. https://balvaure-api.onrender.com). Unset = same-origin /api/v1
// (Vite dev proxy or a reverse-proxy deployment).
const apiOrigin = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const API_BASE = apiOrigin ? `${apiOrigin}/api/v1` : "/api/v1";

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

// Transparent access-token refresh: on a 401 (except auth endpoints), try the
// refresh cookie once, then replay the original request.
let refreshPromise = null;
async function tryRefresh() {
  if (!refreshPromise) {
    refreshPromise = axios
      .post(`${API_BASE}/users/refresh`, {}, { withCredentials: true })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const config = error.config;
    const url = config?.url || "";
    const isAuthCall =
      url.includes("/users/login") ||
      url.includes("/users/register") ||
      url.includes("/users/refresh") ||
      url.includes("/users/me") ||
      url.includes("/users/forgot-password") ||
      url.includes("/users/reset-password");
    if (error.response?.status === 401 && config && !config._retried && !isAuthCall) {
      config._retried = true;
      try {
        await tryRefresh();
        return api(config);
      } catch {
        /* fall through with the original 401 */
      }
    }
    return Promise.reject(error);
  }
);

export const apiErrorMessage = (err, fallback = "Something went wrong. Please try again.") =>
  err?.response?.data?.message || err?.message || fallback;

export const FREE_SHIPPING_THRESHOLD = 999;
export const SHIPPING_FEE = 79;
export const shippingFor = (amount) =>
  amount === 0 || amount >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
