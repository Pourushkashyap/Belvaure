import puppeteer from "puppeteer-core";
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
page.on("response", async (r) => {
  const u = r.url();
  if (u.includes("/api/v1/")) {
    let body = "";
    try { body = (await r.text()).slice(0, 220); } catch {}
    console.log("RESP", r.status(), u.replace("http://localhost:5173", ""), body.replace(/\s+/g, " ").slice(0, 200));
  }
});
page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE-ERR", m.text().slice(0, 200)); });

await page.goto("http://localhost:5173/login", { waitUntil: "networkidle2" });
await page.type("#auth-email", "audit1@test.com");
await page.type("#auth-password", "Strong@123");
await page.evaluate(() => {
  [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Sign In")?.click();
});
await page.waitForFunction(() => location.pathname === "/account", { timeout: 20000 });
console.log("--- logged in, reloading /bag ---");
await page.goto("http://localhost:5173/bag", { waitUntil: "networkidle2" });
await new Promise((r) => setTimeout(r, 3000));
const state = await page.evaluate(() => ({
  url: location.pathname,
  bodyHasItem: document.body.innerText.includes("Oversized Classic"),
  bodyHasEmpty: document.body.innerText.includes("Your bag is empty"),
  guestCart: localStorage.getItem("balvaure_guest_cart_v2"),
  headerText: document.querySelector("header")?.innerText?.replace(/\s+/g, " ").slice(0, 160),
}));
console.log("STATE", JSON.stringify(state, null, 2));
await browser.close();
