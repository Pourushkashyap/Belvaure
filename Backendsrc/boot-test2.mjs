// TEMPORARY: verifies graceful-shutdown handler logic via process.emit
// (Windows cannot deliver real SIGTERM to another process's listeners).
process.env.NODE_ENV = "production";
process.env.PORT = "4101";
process.env.ACCESS_TOKEN_SECRET = "boot-access-secret";
process.env.ACCESS_TOKEN_EXPIRE = "15m";
process.env.REFRESH_TOKEN_SECRET = "boot-refresh-secret";
process.env.REFRESH_TOKEN_EXPIRY = "7d";
process.env.CORS_ORIGIN = "https://balvaure.vercel.app";

const { MongoMemoryServer } = await import("mongodb-memory-server");
const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri().replace(/\/?$/, "") + "/balvaure";

await import("./src/index.js");
await new Promise((r) => setTimeout(r, 3000));
const health = await fetch("http://localhost:4101/api/health");
console.log("HEALTH", health.status);
console.log("EMITTING SIGTERM");
process.emit("SIGTERM");
