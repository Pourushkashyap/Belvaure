import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";

import userRouter from "./routes/user.route.js";
import productRouter from "./routes/product.route.js";
import { categoryRouter, brandRouter } from "./routes/catalog.route.js";
import { cartRouter, wishlistRouter, addressRouter } from "./routes/commerce.route.js";
import { orderRouter, paymentRouter, reviewRouter, couponRouter } from "./routes/order.route.js";
import { adminRouter, supportRouter } from "./routes/admin.route.js";
import { errorHandler, notFound } from "./middleware/error.middleware.js";

const app = express();
app.disable("x-powered-by");
// Behind Render/Vercel proxies, trust the first proxy hop so rate-limit IPs
// and secure-cookie behaviour see the real client address.
app.set("trust proxy", process.env.TRUST_PROXY === "false" ? false : 1);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

// In production never reflect arbitrary origins: only explicitly configured
// origins (CORS_ORIGIN list, falling back to FRONTEND_URL) may call with
// credentials. In development any origin is allowed for convenience.
const configuredOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const corsOrigin =
  configuredOrigins.length > 0
    ? configuredOrigins
    : process.env.NODE_ENV === "production"
      ? [process.env.FRONTEND_URL || "http://localhost:5173"]
      : true;
app.use(cors({ origin: corsOrigin, credentials: true }));

// Generous global limit: a normal shopping session makes ~5-10 API calls per
// page view, so 300/15min (the previous value) locked out real users mid-session.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 100000 : 1500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, statusCode: 429, message: "Too many requests, please try again later" },
});
// Strict limiter applies ONLY to credential endpoints (login/register/reset).
// It must not cover /me, /refresh or /logout: the storefront probes /me on
// every page load, so limiting all /users/* exhausts the budget immediately.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 100000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, statusCode: 429, message: "Too many auth attempts, please try again later" },
});
const credentialPaths = new Set(["/login", "/register", "/forgot-password", "/reset-password"]);
// eslint-disable-next-line no-unused-vars
const credentialLimiter = (req, res, next) => {
  if (req.method === "POST" && credentialPaths.has(req.path)) return authLimiter(req, res, next);
  return next();
};

app.use(
  express.json({
    limit: "1mb",
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(cookieParser());
app.use("/api/", apiLimiter);
// Authenticated JSON must never be served from a shared browser cache
// (Express ETags otherwise produce 304s that can replay another user's
// cached cart/session payload on a shared device).
app.use("/api", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
app.disable("etag");

app.get("/api/health", async (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  return res.status(dbConnected ? 200 : 503).json({
    success: dbConnected,
    statusCode: dbConnected ? 200 : 503,
    message: dbConnected ? "Balvaure API is healthy" : "Database unavailable",
    data: { db: dbConnected ? "connected" : "disconnected", uptimeSeconds: Math.round(process.uptime()) },
  });
});

app.use("/api/v1/users", credentialLimiter, userRouter);
app.use("/api/v1/products", productRouter);
app.use("/api/v1/categories", categoryRouter);
app.use("/api/v1/brands", brandRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/wishlist", wishlistRouter);
app.use("/api/v1/addresses", addressRouter);
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/payments", paymentRouter);
app.use("/api/v1/reviews", reviewRouter);
app.use("/api/v1/coupons", couponRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/support", supportRouter);

app.use(notFound);
app.use(errorHandler);

export { app };
