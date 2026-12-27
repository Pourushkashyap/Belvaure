// TEMPORARY production boot test: spawns real src/index.js as a child process
// (like Render would), checks health/cookies/CORS, then SIGTERMs the child.
import { spawn } from "child_process";

const { MongoMemoryServer } = await import("mongodb-memory-server");
const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri().replace(/\/?$/, "") + "/balvaure";

const mongoose = (await import("mongoose")).default;
await mongoose.connect(uri);
const { User } = await import("./src/model/User.js");
await User.create({ username: "bootadmin", email: "boot@test.com", password: "Password@123", role: "admin" });
await mongoose.disconnect();

const child = spawn("node", ["src/index.js"], {
  cwd: new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
  env: {
    ...process.env,
    NODE_ENV: "production",
    PORT: "4100",
    MONGODB_URI: uri,
    ACCESS_TOKEN_SECRET: "boot-access-secret",
    ACCESS_TOKEN_EXPIRE: "15m",
    REFRESH_TOKEN_SECRET: "boot-refresh-secret",
    REFRESH_TOKEN_EXPIRY: "7d",
    CORS_ORIGIN: "https://balvaure.vercel.app",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
child.stdout.on("data", (d) => process.stdout.write("[child] " + d));
child.stderr.on("data", (d) => process.stderr.write("[child-err] " + d));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let up = false;
for (let i = 0; i < 30 && !up; i++) {
  try {
    const r = await fetch("http://localhost:4100/api/health");
    if (r.ok) { up = true; console.log("HEALTH", r.status, JSON.stringify(await r.json())); }
  } catch { await sleep(1000); }
}
if (!up) { console.log("HEALTH FAILED - killing"); child.kill("SIGKILL"); process.exit(1); }

const login = await fetch("http://localhost:4100/api/v1/users/login", {
  method: "POST",
  headers: { "Content-Type": "application/json", Origin: "https://balvaure.vercel.app" },
  body: JSON.stringify({ email: "boot@test.com", password: "Password@123" }),
});
console.log("LOGIN", login.status);
console.log("ACCESS_COOKIE_FLAGS", login.headers.getSetCookie().find((c) => c.startsWith("accessToken="))?.split(";").slice(1).map((s) => s.trim()).join(" | "));
console.log("CORS_ALLOW_ORIGIN", login.headers.get("access-control-allow-origin"));

const bad = await fetch("http://localhost:4100/api/health", { headers: { Origin: "https://evil.example.com" } });
console.log("BAD_ORIGIN_CORS_HEADER", bad.headers.get("access-control-allow-origin"));

const exited = new Promise((resolve) => child.on("exit", (code, signal) => resolve({ code, signal })));
console.log("SENDING SIGTERM to child pid", child.pid);
child.kill("SIGTERM");
const result = await Promise.race([exited, sleep(15000).then(() => ({ timeout: true }))]);
if (result.timeout) {
  console.log("SHUTDOWN TIMED OUT - SIGKILL");
  child.kill("SIGKILL");
  await exited;
} else {
  console.log("CHILD EXIT", JSON.stringify(result));
}
await mongo.stop();
process.exit(result.timeout ? 2 : result.code ?? 0);
