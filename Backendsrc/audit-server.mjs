// TEMPORARY audit server: in-memory Mongo + seeded catalogue + admin + coupon.
// Deleted after the audit; not part of the app.
process.env.ACCESS_TOKEN_SECRET = "audit-access";
process.env.ACCESS_TOKEN_EXPIRE = "15m";
process.env.REFRESH_TOKEN_SECRET = "audit-refresh";
process.env.REFRESH_TOKEN_EXPIRY = "7d";
process.env.CORS_ORIGIN = "http://localhost:5173";
delete process.env.RAZORPAY_KEY_ID;
delete process.env.RAZORPAY_KEY_SECRET;

const { MongoMemoryServer } = await import("mongodb-memory-server");
const mongo = await MongoMemoryServer.create();
const mongoose = (await import("mongoose")).default;
await mongoose.connect(mongo.getUri());

const { Category } = await import("./src/model/Category.js");
const { Brand } = await import("./src/model/Brand.js");
const { Product } = await import("./src/model/Product.js");
const { Coupon } = await import("./src/model/Coupon.js");
const { User } = await import("./src/model/User.js");

const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=70`;
const S = (labels, stock = 25) => labels.map((label) => ({ label, stock }));

const cats = {};
for (const c of [
  { name: "Men", slug: "men", image: img("photo-1552374196-c4e7ffc6e126") },
  { name: "Women", slug: "women", image: img("photo-1483985988355-763728e1935b") },
  { name: "Kids", slug: "kids", image: img("photo-1503919545889-aef636e10ad4") },
  { name: "Home & Living", slug: "home-and-living", image: img("photo-1586023492125-27b2c045efd7") },
  { name: "Beauty", slug: "beauty", image: img("photo-1596462502278-27bfdc403348") },
  { name: "Studio", slug: "studio", image: img("photo-1498049794561-7780e7231661") },
]) cats[c.slug] = (await Category.create(c))._id;

const brands = {};
for (const n of ["Balvaure", "Urban Thread", "Nova Woman"]) {
  const b = await Brand.create({ name: n, slug: n.toLowerCase().replace(/\s+/g, "-") });
  brands[b.slug] = b._id;
}

const products = [
  ["Oversized Classic Cotton T-Shirt", "balvaure", "men", 899, 1499, S(["S", "M", "L", "XL", "2XL"]), ["White", "Black"], img("photo-1521572163474-6864f9cf17ab"), { isTrending: true, isBestseller: true }],
  ["Floral A-Line Midi Dress", "nova-woman", "women", 1699, 2799, S(["XS", "S", "M", "L", "XL"]), ["Pink"], img("photo-1595777457583-95e059d581b8"), { isTrending: true, isBestseller: true }],
  ["Kids Printed Cotton T-Shirt", "balvaure", "kids", 699, 1199, S(["2-3Y", "4-5Y", "6-7Y"]), ["Assorted"], img("photo-1503919545889-aef636e10ad4"), { isNewArrival: true }],
  ["Ceramic Vase Set of 3", "balvaure", "home-and-living", 999, 1699, S(["Standard"], 40), ["Terracotta"], img("photo-1618220179428-22790b461013"), {}],
  ["Vitamin C Brightening Serum", "balvaure", "beauty", 899, 1499, S(["30ml"], 50), [], img("photo-1556228720-195a672e8a03"), { isBestseller: true }],
  ["Wireless Headphones", "urban-thread", "studio", 4999, 7999, S(["Standard"], 15), ["Black"], img("photo-1505740420928-5e560c06d30e"), { isNewArrival: true }],
  ["Limited Stock Scarf", "nova-woman", "women", 499, 799, [{ label: "Free Size", stock: 2 }], ["Red"], img("photo-1445205170230-053b83016050"), {}],
];
for (const [name, b, c, price, mrp, sizes, colors, image, flags] of products) {
  await Product.create({
    name, sku: name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").slice(0, 30),
    brand: brands[b], category: cats[c], description: `${name} — audit seed product.`,
    images: [image], price, originalPrice: mrp, sizes, colors, ...flags,
    specifications: { Material: "Premium blend", Care: "Machine wash cold" },
  });
}

await Coupon.create({
  code: "WELCOME10", type: "percent", value: 10, maxDiscount: 300, minOrderAmount: 499,
  expiresAt: new Date(Date.now() + 365 * 86400000), isActive: true, description: "10% off",
});
await User.create({
  username: "balvaure.admin", fullName: "Balvaure Admin",
  email: "admin@balvaure.com", password: "Admin@123", role: "admin",
});
console.log("AUDIT SEED READY");

const { app } = await import("./src/app.js");
app.listen(4000, () => console.log("AUDIT API READY on 4000"));
