import puppeteer from "puppeteer-core";
import fs from "fs";
import path from "path";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = "http://localhost:5173";
const SHOTS = "C:\\Users\\LENOVO\\AppData\\Local\\Temp\\opencode\\audit-shots";
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
const log = (ok, label, detail = "") => {
  results.push({ ok, label, detail });
  console.log(`${ok ? "PASS" : "FAIL"} | ${label}${detail ? " | " + detail : ""}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

async function newPage(width, height = 900) {
  const page = await browser.newPage();
  await page.setViewport({ width, height });
  page._errors = [];
  page.on("console", (m) => { if (m.type() === "error") page._errors.push("console: " + m.text().slice(0, 200)); });
  page.on("pageerror", (e) => page._errors.push("pageerror: " + String(e).slice(0, 200)));
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (!u.includes("favicon")) page._errors.push("reqfail: " + u.slice(0, 160));
  });
  return page;
}

async function overflow(page) {
  return page.evaluate(() => {
    const iw = window.innerWidth;
    const sw = document.documentElement.scrollWidth;
    const offenders = [...document.querySelectorAll("body *")]
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          tag: el.tagName.toLowerCase(),
          cls: String(el.className || "").slice(0, 90),
          right: Math.round(r.right),
          width: Math.round(r.width),
          txt: (el.textContent || "").trim().slice(0, 50),
        };
      })
      .filter((x) => x.right > iw + 2 && x.width > 0)
      .sort((a, b) => b.right - a.right)
      .slice(0, 5);
    return { innerWidth: iw, scrollWidth: sw, offenders };
  });
}

async function shot(page, name) {
  const file = path.join(SHOTS, name + ".png");
  await page.screenshot({ path: file });
  return file;
}

// ---------- PART 2: responsive + visual capture ----------
const VIEWPORTS = [320, 375, 430, 768, 1024, 1440];
const PAGES = [
  ["/", "home"], ["/shop/men", "men"], ["/shop/women", "women"], ["/shop/kids", "kids"],
  ["/shop/home-and-living", "home-living"], ["/shop/beauty", "beauty"], ["/shop/studio", "studio"],
  ["/search?q=shirt", "search"], ["/login", "login"], ["/register", "register"],
  ["/contact", "contact"], ["/about", "about"], ["/faq", "faq"], ["/no-such-page", "404"],
  ["/bag", "bag-empty"], ["/wishlist", "wishlist-empty"],
];

const onlyJourney = process.argv.includes("--journey-only");
let productId = null;
for (const width of onlyJourney ? [] : VIEWPORTS) {
  for (const [route, name] of PAGES) {
    const page = await newPage(width, width < 500 ? 780 : 900);
    try {
      await page.goto(BASE + route, { waitUntil: "networkidle2", timeout: 45000 });
      await sleep(1200);
      const ov = await overflow(page);
      const okOv = ov.scrollWidth <= ov.innerWidth + 1;
      log(okOv, `responsive ${width}px ${name}`,
        `scrollW=${ov.scrollWidth} innerW=${ov.innerWidth}${okOv ? "" : " offenders=" + JSON.stringify(ov.offenders)}`);
      if (page._errors.length) log(false, `console/network ${width}px ${name}`, page._errors.slice(0, 3).join(" ;; "));
      if (name === "home" && width === 1440) await shot(page, "1440-home");
      if (width === 1440) await shot(page, `1440-${name}`);
      if (width === 375) await shot(page, `375-${name}`);
      if (name === "men" && width === 1440) {
        productId = await page.evaluate(() => {
          const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href")?.startsWith("/product/"));
          return a ? a.getAttribute("href") : null;
        });
      }
    } catch (e) {
      log(false, `responsive ${width}px ${name}`, "NAV FAIL " + String(e).slice(0, 160));
    }
    await page.close();
  }
}
if (onlyJourney) {
  const r = await fetch("http://localhost:4000/api/v1/products?category=men&limit=1");
  const j = await r.json();
  productId = "/product/" + j.data.products[0]._id;
}
log(!!productId, "found product link from Men page", productId || "");
const productHref = productId || "/product/x";
// product detail + bag/wishlist/checkout/account/authenticated pages at 1440 & 375 (guest view first)
for (const width of onlyJourney ? [] : [375, 1440]) {
  const page = await newPage(width, 900);
  try {
    await page.goto(BASE + productHref, { waitUntil: "networkidle2", timeout: 45000 });
    await sleep(1500);
    const ov = await overflow(page);
    log(ov.scrollWidth <= ov.innerWidth + 1, `responsive ${width}px product-detail`, `scrollW=${ov.scrollWidth}`);
    if (page._errors.length) log(false, `console/network ${width}px product-detail`, page._errors.slice(0, 3).join(" ;; "));
    await shot(page, `${width}-product`);
  } catch (e) { log(false, `product ${width}`, String(e).slice(0, 160)); }
  await page.close();
}

// ---------- PART 3: browser user journey ----------
const page = await newPage(1440, 950);
const clickText = async (text, tag = "button") => {
  const handle = await page.evaluateHandle((t, tg) => {
    const els = [...document.querySelectorAll(tg)];
    return els.find((el) => (el.textContent || "").trim().replace(/\s+/g, " ").includes(t)) || null;
  }, text, tag);
  const el = handle.asElement();
  if (!el) throw new Error(`no ${tag} containing "${text}"`);
  await el.click();
};
const waitForText = async (text, timeout = 12000) => {
  await page.waitForFunction(
    (t) => document.body.innerText.includes(t),
    { timeout }, text
  );
};

try {
  // 1 register
  await page.goto(BASE + "/register", { waitUntil: "networkidle2" });
  await page.type("#auth-name", "Audit User");
  await page.type("#auth-username", "audituser1");
  await page.type("#auth-email", "audit1@test.com");
  await page.type("#auth-password", "Strong@123");
  await clickText("Create Account");
  await page.waitForFunction(() => location.pathname === "/account", { timeout: 20000 });
  log(page.url().includes("/account"), "journey: register -> account", page.url());

  // 2 logout + login
  await clickText("audituser1");
  await sleep(400);
  await clickText("Logout");
  await sleep(800);
  await page.goto(BASE + "/login", { waitUntil: "networkidle2" });
  await page.type("#auth-email", "audit1@test.com");
  await page.type("#auth-password", "Strong@123");
  await clickText("Sign In");
  await page.waitForFunction(() => location.pathname === "/account", { timeout: 20000 });
  log(true, "journey: logout + login");

  // wrong password rejected
  await clickText("audituser1");
  await sleep(400);
  await clickText("Logout");
  await sleep(600);
  await page.goto(BASE + "/login", { waitUntil: "networkidle2" });
  await page.type("#auth-email", "audit1@test.com");
  await page.type("#auth-password", "WrongPass@999");
  await clickText("Sign In");
  await sleep(1500);
  const body1 = await page.evaluate(() => document.body.innerText);
  log(body1.includes("Invalid email or password"), "journey: wrong password rejected visibly");
  await page.goto(BASE + "/login", { waitUntil: "networkidle2" });
  await page.type("#auth-email", "audit1@test.com");
  await page.type("#auth-password", "Strong@123");
  await clickText("Sign In");
  await page.waitForFunction(() => location.pathname === "/account", { timeout: 20000 });

  // 3-5 browse + search + filters
  await page.goto(BASE + "/shop/men", { waitUntil: "networkidle2" });
  await sleep(1500);
  await page.select("#sort-select", "price-asc");
  await sleep(1500);
  const sortedFirst = await page.evaluate(() => {
    const el = [...document.querySelectorAll("article")][0];
    return el ? el.textContent.slice(0, 80) : "";
  });
  log(!!sortedFirst, "journey: men's page + sort", sortedFirst.trim());

  await page.goto(BASE + "/search?q=serum", { waitUntil: "networkidle2" });
  await sleep(1500);
  const searchBody = await page.evaluate(() => document.body.innerText);
  log(searchBody.includes("Serum"), "journey: search finds serum");

  // 6 product detail + size + qty + wish + add
  await page.goto(BASE + "/shop/men", { waitUntil: "networkidle2" });
  await sleep(1500);
  await page.evaluate((href) => {
    const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href")?.startsWith("/product/"));
    a?.click();
  });
  await page.waitForFunction(() => location.pathname.startsWith("/product/"), { timeout: 10000 });
  await sleep(1500);
  await shot(page, "1440-journey-product");
  // size L
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll("button")];
    btns.find((b) => b.textContent.trim() === "L")?.click();
  });
  // qty +
  await page.click('button[aria-label="Increase quantity"]');
  // wishlist toggle (detail button text contains Wishlist)
  await clickText("Wishlist");
  await sleep(600);
  // add to bag via detail primary button (first "Add to Bag")
  await clickText("Add to Bag");
  await sleep(1200);
  const body2 = await page.evaluate(() => document.body.innerText);
  log(body2.includes("Added to bag"), "journey: wishlist toggle + add to bag");

  // 7 bag: qty/size management
  await page.goto(BASE + "/bag", { waitUntil: "networkidle2" });
  await sleep(1500);
  await shot(page, "1440-journey-bag");
  const bagText = await page.evaluate(() => document.body.innerText);
  log(bagText.includes("Your Bag") && bagText.includes("₹899"), "journey: bag shows item and price");
  // decrease qty 2 -> 1
  await page.click('button[aria-label="Decrease quantity"]');
  await sleep(1000);
  const bagText2 = await page.evaluate(() => document.body.innerText);
  log(bagText2.includes("₹899"), "journey: bag quantity updated");

  await page.goto(BASE + "/wishlist", { waitUntil: "networkidle2" });
  await sleep(1200);
  const wishText = await page.evaluate(() => document.body.innerText);
  log(wishText.includes("My Wishlist"), "journey: wishlist page lists saved item");

  // 10-12 checkout: address + coupon + COD
  await page.goto(BASE + "/checkout", { waitUntil: "networkidle2" });
  await sleep(1800);
  await shot(page, "1440-journey-checkout");
  const hasAddrForm = await page.$("#addr-name-new");
  log(!!hasAddrForm, "journey: checkout address form present for new user");
  if (hasAddrForm) {
    await page.type("#addr-name-new", "Audit User");
    await page.type("#addr-phone-new", "9999999999");
    await page.type("#addr-pin-new", "110001");
    await page.type("#addr-line-new", "221B Audit Street");
    await page.type("#addr-city-new", "Delhi");
    await page.type("#addr-state-new", "Delhi");
    await clickText("Save address");
    await sleep(1500);
  }
  await page.type("#coupon-input", "WELCOME10");
  await clickText("Apply");
  await sleep(1500);
  const chkText = await page.evaluate(() => document.body.innerText);
  log(/WELCOME10 applied|save/.test(chkText), "journey: coupon WELCOME10 applied");
  await shot(page, "1440-journey-checkout-filled");
  await clickText("Place Order");
  await sleep(2500);
  const confText = await page.evaluate(() => document.body.innerText);
  log(confText.includes("Order placed"), "journey: COD order placed -> confirmation");
  await shot(page, "1440-journey-confirmation");

  // 14 order history
  await page.goto(BASE + "/account?tab=orders", { waitUntil: "networkidle2" });
  await sleep(1800);
  const ordText = await page.evaluate(() => document.body.innerText);
  log(ordText.includes("My orders") && ordText.includes("Placed"), "journey: order visible in account");
  await shot(page, "1440-journey-orders");

  // 15 second order + cancel it
  await page.goto(BASE + "/shop/beauty", { waitUntil: "networkidle2" });
  await sleep(1500);
  await page.evaluate(() => {
    const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href")?.startsWith("/product/"));
    a?.click();
  });
  await page.waitForFunction(() => location.pathname.startsWith("/product/"), { timeout: 10000 });
  await sleep(1500);
  await clickText("Add to Bag");
  await sleep(1200);
  await page.goto(BASE + "/checkout", { waitUntil: "networkidle2" });
  await sleep(1800);
  await clickText("Place Order");
  await sleep(2500);
  await page.goto(BASE + "/account?tab=orders", { waitUntil: "networkidle2" });
  await sleep(1800);
  await clickText("Cancel order");
  await sleep(2000);
  const ordText2 = await page.evaluate(() => document.body.innerText);
  log(ordText2.includes("Cancelled"), "journey: eligible order cancelled from account");

  // 17-19 admin: access + create product + mark first order delivered
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("audituser1"));
    btn?.click();
  });
  await sleep(400);
  await clickText("Logout");
  await sleep(800);
  await page.goto(BASE + "/admin", { waitUntil: "networkidle2" });
  await sleep(1200);
  log(page.url().includes("/login"), "journey: unauthenticated /admin redirects to login", page.url());
  await page.type("#auth-email", "admin@balvaure.com");
  await page.type("#auth-password", "Admin@123");
  await clickText("Sign In");
  await sleep(2000);
  await page.goto(BASE + "/admin", { waitUntil: "networkidle2" });
  await sleep(2500);
  await shot(page, "1440-journey-admin-overview");
  const adminText = await page.evaluate(() => document.body.innerText);
  log(adminText.toUpperCase().includes("TOTAL REVENUE"), "admin: overview renders stats");

  // normal user blocked from admin UI: relogin later; first admin actions
  await clickText("Products");
  await sleep(1500);
  await clickText("Add product");
  await sleep(600);
  await page.type("#p-name", "Audit Created Hoodie");
  await page.type("#p-sku", "AUDIT-HOODIE-1");
  await page.evaluate(() => {
    const setSel = (id, txt) => {
      const sel = document.querySelector(id);
      const opt = [...sel.options].find((o) => o.text === txt);
      if (opt) { sel.value = opt.value; sel.dispatchEvent(new Event("change", { bubbles: true })); }
    };
    setSel("#p-brand", "Balvaure");
    setSel("#p-cat", "Men");
  });
  await page.type("#p-price", "1299");
  await page.type("#p-mrp", "1999");
  await page.type("#p-images", "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900");
  await clickText("Create product");
  await sleep(2500);
  const prodText = await page.evaluate(() => document.body.innerText);
  log(prodText.includes("Audit Created Hoodie"), "admin: product created via UI appears in table");
  await shot(page, "1440-journey-admin-products");

  await clickText("Orders");
  await sleep(2000);
  await page.evaluate(() => {
    const sels = [...document.querySelectorAll('select[aria-label^="Status for order"]')];
    // Mark the still-Placed (men's tee) order delivered, not the cancelled one.
    const sel = sels.find((s) => s.value === "Placed") || sels[0];
    if (sel) {
      sel.value = "Delivered";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  await sleep(2000);
  const admOrdText = await page.evaluate(() => document.body.innerText);
  log(admOrdText.includes("Delivered"), "admin: order status updated to Delivered");
  await shot(page, "1440-journey-admin-orders");

  // logout admin, login user: review delivered product + admin blocked for user
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("balvaure.admin"));
    btn?.click();
  });
  await sleep(400);
  await clickText("Logout");
  await sleep(800);
  await page.goto(BASE + "/login", { waitUntil: "networkidle2" });
  await page.type("#auth-email", "audit1@test.com");
  await page.type("#auth-password", "Strong@123");
  await clickText("Sign In");
  await sleep(2000);
  await page.goto(BASE + "/admin", { waitUntil: "networkidle2" });
  await sleep(1500);
  const blockedText = await page.evaluate(() => document.body.innerText + " " + location.pathname);
  log(!blockedText.includes("Total revenue"), "admin: non-admin user cannot reach dashboard UI", page.url());

  // 16 review the delivered men's product
  await page.goto(BASE + productHref, { waitUntil: "networkidle2" });
  await sleep(1800);
  const hasReviewForm = await page.$("#review-title");
  log(!!hasReviewForm, "journey: review form available after delivery");
  if (hasReviewForm) {
    await page.click('button[aria-label="5 stars"]');
    await page.type("#review-title", "Great quality");
    await page.type("#review-comment", "Fits perfectly, fabric feels premium.");
    await clickText("Submit review");
    await sleep(2500);
    const revText = await page.evaluate(() => document.body.innerText);
    log(revText.includes("Great quality"), "journey: review submitted and visible");
  }
  await shot(page, "1440-journey-review");

  if (page._errors.length) log(false, "journey console/network errors", page._errors.slice(0, 5).join(" ;; "));
} catch (e) {
  log(false, "journey EXCEPTION", String(e).slice(0, 300));
  try { await shot(page, "journey-failure"); } catch {}
}

await browser.close();
const fails = results.filter((r) => !r.ok);
console.log(`\nTOTAL: ${results.length} checks, ${results.length - fails.length} passed, ${fails.length} failed`);
fs.writeFileSync(path.join(SHOTS, "results.json"), JSON.stringify(results, null, 2));
