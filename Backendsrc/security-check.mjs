// TEMPORARY Part-4 verification against the live audit backend. Deleted after use.
const B = "http://localhost:4000/api/v1";
let pass = 0, fail = 0;
const check = (ok, label, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} | ${label}${detail ? " | " + detail : ""}`);
  ok ? pass++ : fail++;
};
const jar = () => {
  let cookie = "";
  return {
    async req(method, path, body) {
      const res = await fetch(B + path, {
        method,
        headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        redirect: "manual",
      });
      const set = res.headers.getSetCookie?.() || [];
      const pairs = set.map((c) => c.split(";")[0]).filter(Boolean);
      if (pairs.length) {
        const map = new Map(cookie.split("; ").filter(Boolean).map((p) => [p.split("=")[0], p]));
        pairs.forEach((p) => map.set(p.split("=")[0], p));
        cookie = [...map.values()].join("; ");
      }
      const json = await res.json().catch(() => ({}));
      return { status: res.status, json, cookieStr: cookie };
    },
    get cookie() { return cookie; },
    setCookieFrom(str) { cookie = str; },
  };
};

// unauthenticated access
{
  const anon = jar();
  check((await anon.req("GET", "/cart")).status === 401, "unauth GET /cart -> 401");
  check((await anon.req("GET", "/admin/stats")).status === 401, "unauth GET /admin/stats -> 401");
  check((await anon.req("POST", "/products", { name: "x" })).status === 401, "unauth POST /products -> 401");
  check((await anon.req("GET", "/orders/mine")).status === 401, "unauth GET /orders/mine -> 401");
  const pub = await anon.req("GET", "/products?limit=1");
  check(pub.status === 200 && pub.json.data.total >= 1, "public GET /products works", `total=${pub.json.data.total}`);
}

// register a fresh user (also proves authLimiter no longer blocks normal flows)
const user = jar();
const reg = await user.req("POST", "/users/register", {
  username: "secuser1", fullName: "Sec User", email: "sec1@test.com", password: "Password@123",
});
check(reg.status === 201, "register secuser1", `status=${reg.status}`);
check(!JSON.stringify(reg.json).includes("refreshToken"), "register response hides refresh token");
check(!reg.json.data?.user?.password, "register response hides password hash");

// role restrictions for non-admin
{
  const cat = await jar().req("GET", "/categories");
  const brands = await jar().req("GET", "/brands");
  const body = {
    name: "Forbidden Product", brand: brands.json.data.items[0]._id,
    category: cat.json.data.items[0]._id, price: 100,
  };
  check((await user.req("POST", "/products", body)).status === 403, "non-admin POST /products -> 403");
  check((await user.req("GET", "/admin/stats")).status === 403, "non-admin GET /admin/stats -> 403");
  check((await user.req("GET", "/orders/admin")).status === 403, "non-admin GET /orders/admin -> 403");
  check((await user.req("POST", "/coupons", { code: "HACK10", type: "percent", value: 90, expiresAt: new Date(Date.now() + 86400000) })).status === 403, "non-admin POST /coupons -> 403");
}

// stock validation
const products = (await jar().req("GET", "/products?limit=50")).json.data.products;
const scarce = products.find((p) => p.name.includes("Limited Stock"));
const tee = products.find((p) => p.name.includes("Oversized"));
check(!!scarce && scarce.sizes[0].stock === 2, "scarce product stock=2 seed intact", scarce?.sizes?.[0]?.stock);
{
  const over = await user.req("POST", "/cart/items", { productId: scarce._id, size: scarce.sizes[0].label, quantity: 5 });
  check(over.status === 400, "cart add beyond stock -> 400", over.json.message);
  const okAdd = await user.req("POST", "/cart/items", { productId: tee._id, size: "M", quantity: 1 });
  check(okAdd.status === 200, "cart add within stock -> 200");
  const itemId = okAdd.json.data.cart.items[0]._id;
  const overUpd = await user.req("PATCH", `/cart/items/${itemId}`, { quantity: 999 });
  check(overUpd.status === 400, "cart qty update beyond stock -> 400");
}

// duplicate order prevention: place once (clears cart), immediate second attempt must fail
{
  const addr = await user.req("POST", "/addresses", {
    fullName: "Sec User", phone: "9999999999", addressLine: "1 Audit Lane",
    city: "Delhi", state: "Delhi", pincode: "110001",
  });
  check(addr.status === 201, "address created");
  const o1 = await user.req("POST", "/orders", { addressId: addr.json.data.address._id, paymentMethod: "cod" });
  check(o1.status === 201, "COD order placed", `total=${o1.json.data.order?.total}`);
  const o2 = await user.req("POST", "/orders", { addressId: addr.json.data.address._id, paymentMethod: "cod" });
  check(o2.status === 400, "second order on cleared cart -> 400 (no duplicate)", o2.json.message);

  // payment endpoints without credentials
  await user.req("POST", "/cart/items", { productId: tee._id, size: "M", quantity: 1 });
  const rzpOrder = await user.req("POST", "/orders", { addressId: addr.json.data.address._id, paymentMethod: "razorpay" });
  check(rzpOrder.status === 201 && rzpOrder.json.data.order.status === "PaymentPending", "razorpay order starts PaymentPending");
  const co = await user.req("POST", "/payments/create-order", { orderId: rzpOrder.json.data.order._id });
  check(co.status === 503 && co.json.code === "PAYMENT_NOT_CONFIGURED", "create-order without keys -> 503 PAYMENT_NOT_CONFIGURED", `status=${co.status}`);
  const forged = await user.req("POST", "/payments/verify", {
    orderId: rzpOrder.json.data.order._id, razorpayOrderId: "order_fake",
    razorpayPaymentId: "pay_fake", signature: "deadbeef",
  });
  check(forged.status === 400, "forged payment signature -> 400");
}

// admin: cancelled order cannot be revived (new guard) + delivered transition guard
{
  const admin = jar();
  const login = await admin.req("POST", "/users/login", { email: "admin@balvaure.com", password: "Admin@123" });
  check(login.status === 200, "admin login");
  const orders = (await admin.req("GET", "/orders/admin")).json.data.orders;
  const cancelled = orders.find((o) => o.status === "Cancelled");
  check(!!cancelled, "a cancelled order exists from browser journey");
  if (cancelled) {
    const revive = await admin.req("PATCH", `/orders/${cancelled._id}/status`, { status: "Delivered" });
    check(revive.status === 400, "cancelled -> Delivered blocked -> 400", revive.json.message);
  }
  const stats = await admin.req("GET", "/admin/stats");
  check(stats.status === 200, "admin stats 200", `revenue=${stats.json.data.totalRevenue} orders=${stats.json.data.totalOrders}`);
}

// refresh rotation: old token single-use
{
  const fresh = jar();
  const login = await fresh.req("POST", "/users/login", { email: "sec1@test.com", password: "Password@123" });
  const oldCookie = login.cookieStr;
  const r1 = await fresh.req("POST", "/users/refresh");
  check(r1.status === 200, "refresh works with valid cookie");
  const reuser = jar();
  reuser.setCookieFrom(oldCookie);
  const r2 = await reuser.req("POST", "/users/refresh");
  check(r2.status === 401, "reused old refresh token -> 401");
}

// password reset flow (dev link returned because SMTP unset + non-production)
{
  const forgot = await jar().req("POST", "/users/forgot-password", { email: "sec1@test.com" });
  const token = forgot.json.data?.devResetToken;
  check(!!token, "forgot-password returns dev token (no SMTP configured)", forgot.json.data?.devResetUrl ? "with devResetUrl" : "no url");
  if (token) {
    const reset = await jar().req("POST", "/users/reset-password", { token, password: "NewPassword@456" });
    check(reset.status === 200, "reset-password works");
    const oldLogin = await jar().req("POST", "/users/login", { email: "sec1@test.com", password: "Password@123" });
    check(oldLogin.status === 401, "old password rejected after reset");
    const newLogin = await jar().req("POST", "/users/login", { email: "sec1@test.com", password: "NewPassword@456" });
    check(newLogin.status === 200, "new password accepted after reset");
    const reuseToken = await jar().req("POST", "/users/reset-password", { token, password: "Another@789" });
    check(reuseToken.status === 400, "reset token single-use -> 400 on reuse");
  }
}

console.log(`\nSECURITY CHECKS: ${pass} passed, ${fail} failed`);
