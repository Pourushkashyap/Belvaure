import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";

const REQUIRED_ALWAYS = ["MONGODB_URI", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET"];
const isProd = process.env.NODE_ENV === "production";

function validateEnv() {
  const required = [...REQUIRED_ALWAYS];
  if (isProd) {
    // Cross-origin credentialed calls need an explicit allow-list in production.
    if (!process.env.CORS_ORIGIN && !process.env.FRONTEND_URL) required.push("CORS_ORIGIN (or FRONTEND_URL)");
  }
  const missing = required.filter((name) => !process.env[name.split(" ")[0]]);
  if (missing.length) {
    // Names only — never log values.
    console.error(`Missing required environment variables: ${missing.join(", ")}`);
    process.exit(1);
  }
  if (isProd) {
    const optional = [
      ["RAZORPAY_KEY_ID", "online payments disabled (COD only)"],
      ["CLOUDINARY_CLOUD_NAME", "image uploads disabled (URL images only)"],
      ["SMTP_HOST", "password-reset emails disabled"],
    ];
    for (const [name, effect] of optional) {
      if (!process.env[name]) console.warn(`[config] ${name} not set — ${effect}`);
    }
  }
}

validateEnv();

const { app } = await import("./app.js");
const { connectDB } = await import("./db/index.js");
const { startPaymentExpirySweep, stopPaymentExpirySweep } = await import(
  "./services/orderExpiry.service.js"
);

const PORT = process.env.PORT || 4000;
let server;

async function shutdown(signal) {
  console.log(`${signal} received — shutting down gracefully`);
  stopPaymentExpirySweep();
  const force = setTimeout(() => process.exit(1), 10000);
  force.unref?.();
  try {
    if (server) {
      await new Promise((resolve) => {
        server.close(resolve);
        // Don't hang on idle keep-alive sockets (fetch/browser clients).
        server.closeIdleConnections?.();
      });
    }
    await mongoose.disconnect();
    console.log("Server closed, database disconnected");
    process.exit(0);
  } catch (err) {
    console.error("Error during shutdown:", err.message);
    process.exit(1);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

connectDB()
  .then(() => {
    server = app.listen(PORT, () => console.log(`Balvaure API listening on port ${PORT}`));
    startPaymentExpirySweep();
  })
  .catch((error) => {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  });
