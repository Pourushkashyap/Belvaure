// TEMPORARY responsive verification of the profile dropdown. Deleted after use.
import { spawn } from "child_process";

const BACKEND = new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const FRONTEND = BACKEND.replace(/Backendsrc\/?$/, "Balvaure");
// puppeteer-core is installed in the frontend folder; import it by path.
const puppeteer = (
  await import(
    "file:///" + FRONTEND.replace(/\\/g, "/") + "/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js"
  )
).default;
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kids = [];

const { MongoMemoryServer } = await import("mongodb-memory-server");
const mongo = await MongoMemoryServer.create();
const uri = mongo.getUri().replace(/\/?$/, "") + "/balvaure";

const mongoose = (await import("mongoose")).default;
await mongoose.connect(uri);
const { User } = await import("./src/model/User.js");
await User.create({
  username: "pourush_7982",
  fullName: "Pourush Kashyap",
  email: "pourushkashyap06@gmail.com",
  password: "Password@123",
});
console.log("WRAPPER DB", mongoose.connection.host, mongoose.connection.port, mongoose.connection.name,
  "users=", await mongoose.connection.db.collection("users").countDocuments());
{
  const bcrypt = (await import("bcrypt")).default;
  const u = await User.findOne({ email: "pourushkashyap06@gmail.com" }).select("+password");
  console.log("WRAPPER HASH CHECK", u.password.slice(0, 7), "compare=", await bcrypt.compare("Password@123", u.password));
}
await mongoose.disconnect();

const env = {
  ...process.env, NODE_ENV: "development", PORT: "4000", MONGODB_URI: uri,
  ACCESS_TOKEN_SECRET: "dd-access", ACCESS_TOKEN_EXPIRE: "15m",
  REFRESH_TOKEN_SECRET: "dd-refresh", REFRESH_TOKEN_EXPIRY: "7d",
  CORS_ORIGIN: "http://localhost:5173",
};
function run(file, args, opts) {
  const child = spawn(file, args, { ...opts, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (d) => process.stdout.write("[child] " + d));
  child.stderr.on("data", (d) => process.stderr.write("[child-err] " + d));
  kids.push(child);
  return child;
}
console.log("MONGO URI", uri);
run(process.execPath, ["src/index.js"], { cwd: BACKEND, env });
run(process.execPath, [FRONTEND + "\\node_modules\\vite\\bin\\vite.js", "--port", "5173", "--strictPort"], { cwd: FRONTEND, env: process.env });

let up = false;
for (let i = 0; i < 40 && !up; i++) {
  try { const r = await fetch("http://localhost:4000/api/health"); if (r.ok) up = true; } catch {}
  if (!up) await sleep(1000);
}
console.log("backend up:", up);
{
  const probe = await fetch("http://localhost:4000/api/v1/users/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "pourushkashyap06@gmail.com", password: "Password@123" }),
  });
  console.log("DIRECT LOGIN PROBE", probe.status, (await probe.text()).slice(0, 160));
}
for (let i = 0; i < 40; i++) {
  try { const r = await fetch("http://localhost:5173/"); if (r.ok) { console.log("vite up"); break; } } catch {}
  await sleep(1000);
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
await page.goto("http://localhost:5173/login", { waitUntil: "networkidle2" });
await page.type("#auth-email", "pourushkashyap06@gmail.com");
await page.type("#auth-password", "Password@123");
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Sign In")?.click();
});
page.on("console", (m) => { if (m.type() === "error") console.log("PAGE-ERR", m.text().slice(0, 200)); });
try {
  await page.waitForFunction(() => location.pathname === "/account", { timeout: 20000 });
} catch {
  await page.screenshot({ path: "C:\\Users\\LENOVO\\AppData\\Local\\Temp\\opencode\\dropdown-login-fail.png" });
  console.log("LOGIN FAIL url=", page.url(), "body=", (await page.evaluate(() => document.body.innerText)).slice(0, 400));
  throw new Error("login timeout");
}
console.log("logged in OK");

let fails = 0;
for (const width of [320, 375, 430, 768, 1024, 1440]) {
  await page.setViewport({ width, height: 850 });
  await page.goto("http://localhost:5173/", { waitUntil: "networkidle2" });
  await sleep(1200);
  await page.evaluate(() => {
    [...document.querySelectorAll("button")].find((b) => b.textContent.includes("pourush_7982"))?.click();
  });
  await sleep(500);
  const m = await page.evaluate(() => {
    const dd = document.querySelector('[role="menu"]');
    if (!dd) return { missing: true };
    const dr = dd.getBoundingClientRect();
    const span = [...dd.querySelectorAll("span")].find((s) => s.textContent.includes("@"));
    const sr = span?.getBoundingClientRect();
    const cs = span ? getComputedStyle(span) : null;
    return {
      vw: window.innerWidth,
      scrollW: document.documentElement.scrollWidth,
      ddLeft: Math.round(dr.left), ddRight: Math.round(dr.right), ddWidth: Math.round(dr.width),
      emailRight: sr ? Math.round(sr.right) : null,
      emailInBox: sr ? sr.right <= dr.right - 8 + 1 : false,
      emailText: span?.textContent.trim(),
      overflowWrap: cs?.overflowWrap,
      wordBreak: cs?.overflowWrap === "anywhere" ? cs.wordBreak : cs?.wordBreak,
      innerTextHasEmail: dd.innerText.includes("pourushkashyap06@gmail.com"),
    };
  });
  const ok = !m.missing && m.ddRight <= m.vw + 1 && m.ddLeft >= -1 && m.scrollW <= m.vw + 1 && m.emailInBox && m.innerTextHasEmail;
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"} | ${width}px | ${JSON.stringify(m)}`);
  if (width === 320) await page.screenshot({ path: "C:\\Users\\LENOVO\\AppData\\Local\\Temp\\opencode\\dropdown-320.png" });
  if (width === 1440) await page.screenshot({ path: "C:\\Users\\LENOVO\\AppData\\Local\\Temp\\opencode\\dropdown-1440.png" });
}
console.log("TOTAL FAILS:", fails);

await browser.close();
for (const c of kids) { try { c.kill(); } catch {} }
await sleep(500);
await mongo.stop().catch(() => {});
process.exit(fails ? 1 : 0);
