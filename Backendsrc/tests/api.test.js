import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import crypto from "crypto";

process.env.ACCESS_TOKEN_SECRET = "test-access-secret";
process.env.ACCESS_TOKEN_EXPIRE = "15m";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-secret";
process.env.REFRESH_TOKEN_EXPIRY = "7d";
process.env.NODE_ENV = "test";

let app, models, mongoServer, product, categorySlug = "men";

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  app = (await import("../src/app.js")).app;
  models = {
    Category: (await import("../src/model/Category.js")).Category,
    Brand: (await import("../src/model/Brand.js")).Brand,
    Product: (await import("../src/model/Product.js")).Product,
    User: (await import("../src/model/User.js")).User,
    Order: (await import("../src/model/Order.js")).Order,
  };
  const category = await models.Category.create({ name: "Men", slug: categorySlug, isActive: true });
  const brand = await models.Brand.create({ name: "Balvaure", slug: "balvaure", isActive: true });
  product = await models.Product.create({
    name: "Test Oversized Tee",
    sku: "TEST-TEE-1",
    brand: brand._id,
    category: category._id,
    description: "A test product",
    images: ["https://example.com/tee.jpg"],
    price: 899,
    originalPrice: 1499,
    sizes: [
      { label: "M", stock: 5 },
      { label: "L", stock: 2 },
    ],
    colors: ["White"],
    tags: ["tshirt"],
    isTrending: true,
  });
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

const registerUser = async (suffix = "user1") =>
  request(app).post("/api/v1/users/register").send({
    username: suffix,
    fullName: "Test User",
    email: `${suffix}@test.com`,
    password: "Password@123",
  });

describe("health + auth", () => {
  it("health endpoint works", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
  });

  it("registers without leaking the password hash", async () => {
    const res = await registerUser();
    expect(res.status).toBe(201);
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.user.refreshToken).toBeUndefined();
    expect(res.headers["set-cookie"]?.join(" ")).toContain("accessToken");
  });

  it("rejects duplicate registration and weak passwords", async () => {
    expect((await registerUser()).status).toBe(409);
    const weak = await request(app).post("/api/v1/users/register").send({
      username: "weakuser", email: "weak@test.com", password: "short",
    });
    expect(weak.status).toBe(422);
  });

  it("rejects a WRONG password on login (regression: missing await)", async () => {
    const res = await request(app).post("/api/v1/users/login").send({
      email: "user1@test.com", password: "WrongPassword1",
    });
    expect(res.status).toBe(401);
  });

  it("logs in with the correct password and /me requires auth", async () => {
    const agent = request.agent(app);
    const login = await agent.post("/api/v1/users/login").send({
      email: "user1@test.com", password: "Password@123",
    });
    expect(login.status).toBe(200);
    expect((await agent.get("/api/v1/users/me")).status).toBe(200);
    // /me is a session probe: guests get 200 {user:null}, protected routes still 401.
    const guestMe = await request(app).get("/api/v1/users/me");
    expect(guestMe.status).toBe(200);
    expect(guestMe.body.data.user).toBeNull();
    expect((await request(app).get("/api/v1/cart")).status).toBe(401);
    // stash for later suites via global
    globalThis.testAgent = agent;
  });

  it("rotates refresh tokens (old token single-use)", async () => {
    const login = await request(app).post("/api/v1/users/login").send({
      email: "user1@test.com", password: "Password@123",
    });
    const cookies = login.headers["set-cookie"] || [];
    const refreshCookie = cookies.find((c) => c.startsWith("refreshToken="));
    expect(refreshCookie).toBeTruthy();
    const first = await request(app).post("/api/v1/users/refresh").set("Cookie", refreshCookie);
    expect(first.status).toBe(200);
    const reuse = await request(app).post("/api/v1/users/refresh").set("Cookie", refreshCookie);
    expect(reuse.status).toBe(401);
  });
});

describe("products", () => {
  it("lists, searches and filters products", async () => {
    const all = await request(app).get("/api/v1/products");
    expect(all.status).toBe(200);
    expect(all.body.data.total).toBeGreaterThanOrEqual(1);

    const searched = await request(app).get("/api/v1/products?search=Test%20Oversized");
    expect(searched.body.data.total).toBe(1);

    const byCategory = await request(app).get(`/api/v1/products?category=${categorySlug}`);
    expect(byCategory.body.data.total).toBe(1);

    const byPrice = await request(app).get("/api/v1/products?maxPrice=500");
    expect(byPrice.body.data.total).toBe(0);

    const pricey = await request(app).get("/api/v1/products?minPrice=500&sort=price-asc");
    expect(pricey.body.data.products[0].name).toContain("Test");

    const multiSize = await request(app).get("/api/v1/products?size=M,L");
    expect(multiSize.body.data.total).toBe(1);
    const noSize = await request(app).get("/api/v1/products?size=XXL");
    expect(noSize.body.data.total).toBe(0);
  });

  it("suggestions respond", async () => {
    const res = await request(app).get("/api/v1/products/suggestions?q=Test");
    expect(res.status).toBe(200);
    expect(res.body.data.suggestions.length).toBeGreaterThan(0);
  });

  it("non-admin cannot create products", async () => {
    const res = await globalThis.testAgent.post("/api/v1/products").send({
      name: "Nope", brand: String(product.brand), category: String(product.category), price: 100,
    });
    expect(res.status).toBe(403);
  });
});

describe("cart, wishlist, address, checkout", () => {
  it("cart validates stock and totals", async () => {
    const agent = globalThis.testAgent;
    const added = await agent.post("/api/v1/cart/items").send({ productId: String(product._id), size: "M", quantity: 2 });
    expect(added.status).toBe(200);
    expect(added.body.data.cart.subtotal).toBe(1798);

    const tooMany = await agent.post("/api/v1/cart/items").send({ productId: String(product._id), size: "L", quantity: 3 });
    expect(tooMany.status).toBe(400);

    const wish = await agent.post("/api/v1/wishlist/items").send({ productId: String(product._id) });
    expect(wish.status).toBe(200);
    expect(wish.body.data.products.length).toBe(1);
  });

  it("creates address, coupon and COD order; stock and cart update", async () => {
    const agent = globalThis.testAgent;
    const addr = await agent.post("/api/v1/addresses").send({
      fullName: "Test User", phone: "9999999999", addressLine: "123 Test Street",
      city: "Delhi", state: "Delhi", pincode: "110001",
    });
    expect(addr.status).toBe(201);
    globalThis.addressId = addr.body.data.address._id;

    // admin creates a coupon
    const admin = new models.User({
      username: "boss", email: "boss@test.com", password: "Password@123", role: "admin",
    });
    await admin.save();
    const adminAgent = request.agent(app);
    expect((await adminAgent.post("/api/v1/users/login").send({ email: "boss@test.com", password: "Password@123" })).status).toBe(200);
    globalThis.adminAgent = adminAgent;

    const coupon = await adminAgent.post("/api/v1/coupons").send({
      code: "SAVE10", type: "percent", value: 10, minOrderAmount: 0,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
    });
    expect(coupon.status).toBe(201);

    const validated = await agent.post("/api/v1/coupons/validate").send({ code: "SAVE10" });
    expect(validated.status).toBe(200);
    expect(validated.body.data.discount).toBe(179); // 10% of 1798 floored

    const order = await agent.post("/api/v1/orders").send({
      addressId: globalThis.addressId, paymentMethod: "cod", couponCode: "SAVE10",
    });
    expect(order.status).toBe(201);
    expect(order.body.data.order.total).toBe(1798 - 179); // free shipping >= 999
    globalThis.orderId = order.body.data.order._id;

    const after = await models.Product.findById(product._id);
    expect(after.sizes.find((s) => s.label === "M").stock).toBe(3);

    const cartRes = await agent.get("/api/v1/cart");
    expect(cartRes.body.data.cart.itemCount).toBe(0);

    // coupon single-use per customer
    await agent.post("/api/v1/cart/items").send({ productId: String(product._id), size: "M", quantity: 1 });
    const reuse = await agent.post("/api/v1/coupons/validate").send({ code: "SAVE10" });
    expect(reuse.status).toBe(400);
    await agent.delete("/api/v1/cart");
  });

  it("review requires delivered purchase, then updates rating", async () => {
    const agent = globalThis.testAgent;
    const early = await agent.post(`/api/v1/reviews/product/${product._id}`).send({ rating: 5, comment: "Great" });
    expect(early.status).toBe(403);

    const delivered = await globalThis.adminAgent
      .patch(`/api/v1/orders/${globalThis.orderId}/status`)
      .send({ status: "Delivered" });
    expect(delivered.status).toBe(200);

    const review = await agent.post(`/api/v1/reviews/product/${product._id}`).send({ rating: 4, title: "Good", comment: "Nice fit" });
    expect(review.status).toBe(201);

    const dup = await agent.post(`/api/v1/reviews/product/${product._id}`).send({ rating: 5 });
    expect(dup.status).toBe(409);

    const updated = await models.Product.findById(product._id);
    expect(updated.ratingAverage).toBe(4);
    expect(updated.ratingCount).toBe(1);

    const cancel = await agent.post(`/api/v1/orders/${globalThis.orderId}/cancel`).send({});
    expect(cancel.status).toBe(400); // delivered orders cannot be customer-cancelled
  });

  it("razorpay endpoints report not-configured 503 (no fake success)", async () => {
    const agent = globalThis.testAgent;
    // fresh razorpay order
    await agent.post("/api/v1/cart/items").send({ productId: String(product._id), size: "M", quantity: 1 });
    const order = await agent.post("/api/v1/orders").send({
      addressId: globalThis.addressId, paymentMethod: "razorpay",
    });
    expect(order.status).toBe(201);
    const res = await agent.post("/api/v1/payments/create-order").send({ orderId: order.body.data.order._id });
    expect(res.status).toBe(503);
    expect(res.body.code).toBe("PAYMENT_NOT_CONFIGURED");
    globalThis.rzpOrderId = order.body.data.order._id;
  });

  it("verifies genuine Razorpay HMAC signatures and rejects forged ones", async () => {
    process.env.RAZORPAY_KEY_SECRET = "test-secret-for-hmac";
    const agent = globalThis.testAgent;
    const order = await models.Order.findById(globalThis.rzpOrderId);
    order.razorpayOrderId = "order_test_123";
    await order.save();

    const paysig = (pid) =>
      crypto.createHmac("sha256", "test-secret-for-hmac").update(`order_test_123|${pid}`).digest("hex");

    const forged = await agent.post("/api/v1/payments/verify").send({
      orderId: globalThis.rzpOrderId, razorpayOrderId: "order_test_123",
      razorpayPaymentId: "pay_forged", signature: "deadbeef",
    });
    expect(forged.status).toBe(400);

    const good = await agent.post("/api/v1/payments/verify").send({
      orderId: globalThis.rzpOrderId, razorpayOrderId: "order_test_123",
      razorpayPaymentId: "pay_real_1", signature: paysig("pay_real_1"),
    });
    expect(good.status).toBe(200);
    expect(good.body.data.order.paymentStatus).toBe("paid");
  });

  it("payment expiry sweep releases reserved stock for stale orders only", async () => {
    const agent = globalThis.testAgent;
    const { sweepExpiredPaymentOrders, expireOrderIfStale } = await import("../src/services/orderExpiry.service.js");
    const before = (await models.Product.findById(product._id)).sizes.find((s) => s.label === "M").stock;

    await agent.post("/api/v1/cart/items").send({ productId: String(product._id), size: "M", quantity: 1 });
    const orderRes = await agent.post("/api/v1/orders").send({
      addressId: globalThis.addressId, paymentMethod: "razorpay",
    });
    expect(orderRes.status).toBe(201);
    const orderId = orderRes.body.data.order._id;
    const afterOrder = (await models.Product.findById(product._id)).sizes.find((s) => s.label === "M").stock;
    expect(afterOrder).toBe(before - 1);

    // Fresh order is NOT expired.
    const fresh = await models.Order.findById(orderId);
    expect(await expireOrderIfStale(fresh)).toBe(false);

    // Backdate beyond the payment window, then sweep.
    // (Raw driver collection: Mongoose timestamps make createdAt immutable via updateOne.)
    await mongoose.connection.db.collection("orders").updateOne(
      { _id: new mongoose.Types.ObjectId(orderId) },
      { $set: { createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) } }
    );
    const expiredCount = await sweepExpiredPaymentOrders();
    expect(expiredCount).toBeGreaterThanOrEqual(1);

    const expired = await models.Order.findById(orderId);
    expect(expired.status).toBe("Cancelled");
    const afterSweep = (await models.Product.findById(product._id)).sizes.find((s) => s.label === "M").stock;
    expect(afterSweep).toBe(before);
  });

  it("image upload reports 503 when Cloudinary is not configured", async () => {
    const res = await globalThis.adminAgent
      .post("/api/v1/products/upload-images")
      .attach("images", Buffer.from("not-a-real-png"), "test.png");
    expect(res.status).toBe(503);
    expect(res.body.code).toBe("IMAGE_STORAGE_NOT_CONFIGURED");
  });

  it("admin stats are admin-only", async () => {
    expect((await globalThis.testAgent.get("/api/v1/admin/stats")).status).toBe(403);
    const stats = await globalThis.adminAgent.get("/api/v1/admin/stats");
    expect(stats.status).toBe(200);
    expect(stats.body.data.totalProducts).toBeGreaterThanOrEqual(1);
    expect(stats.body.data.totalRevenue).toBeGreaterThan(0);
  });
});
