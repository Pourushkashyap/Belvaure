import dotenv from "dotenv";
dotenv.config();

const { connectDB } = await import("../db/index.js");
const { Category } = await import("../model/Category.js");
const { Brand } = await import("../model/Brand.js");
const { Product } = await import("../model/Product.js");
const { Coupon } = await import("../model/Coupon.js");
const { User } = await import("../model/User.js");

// Dummy catalogue images are requested pre-cropped to the exact aspect ratios
// used by the storefront cards, so subjects are never awkwardly cut by CSS:
// products render in 3:4 cards, category tiles in 4:5.
const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&h=1200&q=70`;
const imgCategory = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&h=1125&q=70`;
const S = (labels, stock = 25) => labels.map((label) => ({ label, stock }));
const CLOTHING = ["S", "M", "L", "XL", "2XL"];
const SHOES = ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10"];

const categories = [
  { name: "Men", slug: "men", image: imgCategory("photo-1552374196-c4e7ffc6e126"), description: "Shirts, tees, denim and more for men." },
  { name: "Women", slug: "women", image: imgCategory("photo-1483985988355-763728e1935b"), description: "Dresses, ethnic sets, tops and more for women." },
  { name: "Kids", slug: "kids", image: imgCategory("photo-1503919545889-aef636e10ad4"), description: "Playful, comfortable styles for kids." },
  { name: "Home & Living", slug: "home-and-living", image: imgCategory("photo-1586023492125-27b2c045efd7"), description: "Furniture, decor and living essentials." },
  { name: "Beauty", slug: "beauty", image: imgCategory("photo-1596462502278-27bfdc403348"), description: "Skincare, makeup and grooming." },
  { name: "Studio", slug: "studio", image: imgCategory("photo-1498049794561-7780e7231661"), description: "Tech accessories and studio gear." },
];

const brands = ["Balvaure", "Urban Thread", "Nova Woman", "Little Steps", "Casa Living", "GlowLab", "Studio Gear"]
  .map((name) => ({ name, slug: name.toLowerCase().replace(/\s+/g, "-") }));

// [name, brandSlug, categorySlug, price, originalPrice, sizes, colors, images, flags, tags]
const products = [
  ["Oversized Classic Cotton T-Shirt", "balvaure", "men", 899, 1499, S(CLOTHING), ["White", "Black"], [img("photo-1521572163474-6864f9cf17ab"), img("photo-1576566588028-4147f3842f27")], { isTrending: true, isBestseller: true }, ["tshirt", "cotton", "oversized"]],
  ["Slim Fit Oxford Shirt", "urban-thread", "men", 1399, 2199, S(CLOTHING), ["Blue", "White"], [img("photo-1596755094514-f87e34085b2c")], { isBestseller: true }, ["shirt", "formal"]],
  ["Stretchable Slim Jeans", "urban-thread", "men", 1799, 2999, S(["28", "30", "32", "34", "36"]), ["Blue"], [img("photo-1542272604-787c3835535d"), img("photo-1541099649105-f69ad21f3246")], { isTrending: true }, ["jeans", "denim"]],
  ["Knitted Polo T-Shirt", "balvaure", "men", 1199, 1899, S(CLOTHING), ["Navy", "Olive"], [img("photo-1602810318383-e386cc2a3ccf")], { isNewArrival: true }, ["polo", "knit"]],
  ["Graphic Print Crew-Neck Tee", "urban-thread", "men", 799, 1299, S(CLOTHING), ["Black"], [img("photo-1620799140408-edc6dcb6d633")], { isNewArrival: true }, ["graphic", "tshirt"]],
  ["{f} Relaxed Linen Shirt", "balvaure", "men", 1599, 2499, S(CLOTHING), ["Beige"], [img("photo-1523381210434-271e8be1f52b")], { isTrending: true }, ["linen", "summer"]],
  ["Floral A-Line Midi Dress", "nova-woman", "women", 1699, 2799, S(["XS", "S", "M", "L", "XL"]), ["Pink"], [img("photo-1595777457583-95e059d581b8"), img("photo-1509631179647-0177331693ae")], { isTrending: true, isBestseller: true }, ["dress", "floral"]],
  ["High-Waist Pleated Skirt", "nova-woman", "women", 1299, 1999, S(["XS", "S", "M", "L"]), ["Mustard"], [img("photo-1594633312681-425c7b97ccd1")], { isNewArrival: true }, ["skirt"]],
  ["Tailored Wool-Blend Coat", "balvaure", "women", 3999, 6499, S(["S", "M", "L", "XL"]).map((s) => ({ ...s, stock: 8 })), ["Camel"], [img("photo-1529139574466-a303027c1d8b")], { isBestseller: true }, ["coat", "winter"]],
  ["Everyday Relaxed Kurta Set", "nova-woman", "women", 1899, 2999, S(["S", "M", "L", "XL", "2XL"]), ["Teal"], [img("photo-1515886657613-9f3515b0c78f")], {}, ["ethnic", "kurta"]],
  ["Cropped Denim Jacket", "urban-thread", "women", 2199, 3499, S(["S", "M", "L"]), ["Blue"], [img("photo-1445205170230-053b83016050")], { isNewArrival: true }, ["jacket", "denim"]],
  ["Soft Knit Sweater", "nova-woman", "women", 1499, 2299, S(["S", "M", "L", "XL"]), ["Cream"], [img("photo-1434389677669-e08b4cac3105")], {}, ["sweater", "knit"]],
  ["Kids Printed Cotton T-Shirt Pack", "little-steps", "kids", 699, 1199, S(["2-3Y", "4-5Y", "6-7Y", "8-9Y"]), ["Assorted"], [img("photo-1445633629932-0029acc44e88")], { isBestseller: true }, ["kids", "tshirt"]],
  ["Kids Denim Dungaree", "little-steps", "kids", 1199, 1899, S(["2-3Y", "4-5Y", "6-7Y"]), ["Blue"], [img("photo-1519238263530-99bdd11df2ea")], { isNewArrival: true }, ["kids", "denim"]],
  ["Kids Party Frock", "little-steps", "kids", 1499, 2399, S(["3-4Y", "5-6Y", "7-8Y"]), ["Red"], [img("photo-1476234251651-f353703a034d")], {}, ["kids", "dress"]],
  ["Bouclé Accent Chair", "casa-living", "home-and-living", 8999, 13999, S(["Standard"], 6), ["Cream"], [img("photo-1586023492125-27b2c045efd7")], { isTrending: true }, ["furniture", "chair"]],
  ["Minimal Table Lamp", "casa-living", "home-and-living", 1499, 2499, S(["Standard"], 30), ["Black"], [img("photo-1616486338812-3dadae4b4ace")], {}, ["lighting", "lamp"]],
  ["Ceramic Vase Set of 3", "casa-living", "home-and-living", 999, 1699, S(["Standard"], 40), ["Terracotta"], [img("photo-1618220179428-22790b461013")], { isNewArrival: true }, ["decor", "vase"]],
  ["Vitamin C Brightening Serum", "glowlab", "beauty", 899, 1499, S(["30ml"], 50), [], [img("photo-1556228720-195a672e8a03"), img("photo-1620916566398-39f1143ab7be")], { isBestseller: true, isTrending: true }, ["serum", "skincare"]],
  ["Matte Lipstick Kit", "glowlab", "beauty", 649, 999, S(["Set of 4"], 60), ["Red", "Nude"], [img("photo-1512496015851-a90fb38ba796")], {}, ["makeup", "lipstick"]],
  ["Gentle Foaming Cleanser", "glowlab", "beauty", 449, 699, S(["150ml"], 80), [], [img("photo-1556228453-efd6c1ff04f6")], { isNewArrival: true }, ["cleanser", "skincare"]],
  ["Complete Makeup Brush Set", "glowlab", "beauty", 1199, 1999, S(["12 pcs"], 35), [], [img("photo-1522335789203-aabd1fc54bc9")], {}, ["makeup", "brushes"]],
  ["Wireless Noise-Cancelling Headphones", "studio-gear", "studio", 4999, 7999, S(["Standard"], 15), ["Black"], [img("photo-1498049794561-7780e7231661"), img("photo-1505740420928-5e560c06d30e")], { isTrending: true }, ["audio", "headphones"]],
  ["Smart Fitness Watch", "studio-gear", "studio", 5999, 9999, S(["Standard"], 12), ["Black"], [img("photo-1550009158-9ebf69173e03")], { isNewArrival: true }, ["watch", "fitness"]],
  ["Minimal Leather Sneakers", "urban-thread", "men", 2499, 3999, S(SHOES), ["White"], [img("photo-1549298916-b41d501d3772")], { isBestseller: true }, ["shoes", "sneakers"]],
  // --- Extended catalogue (all images verified live, pre-cropped 3:4) ---
  ["Tailored Single-Breasted Blazer", "urban-thread", "men", 3499, 5499, S(CLOTHING), ["Navy"], [img("photo-1507680434567-5739c80be1ac"), img("photo-1594938298603-c8148c4dae35")], { isTrending: true }, ["blazer", "formal"]],
  ["Classic Crew-Neck White Tee", "balvaure", "men", 699, 1199, S(CLOTHING), ["White"], [img("photo-1562157873-818bc0726f68")], { isBestseller: true }, ["tshirt", "basics"]],
  ["Essential Pima Cotton Tee", "balvaure", "men", 999, 1699, S(CLOTHING), ["White"], [img("photo-1617137968427-85924c800a22")], { isNewArrival: true }, ["tshirt", "premium"]],
  ["Street Style Long Coat", "urban-thread", "men", 4299, 6999, S(CLOTHING), ["Black"], [img("photo-1488161628813-04466f872be2")], { isNewArrival: true }, ["coat", "winter"]],
  ["Relaxed Everyday Hoodie", "balvaure", "men", 1299, 2199, S(CLOTHING), ["Mustard"], [img("photo-1556821840-3a63f95609a7")], {}, ["hoodie", "sweatshirt"]],
  ["Folded Denim Jeans", "urban-thread", "men", 1699, 2799, S(["28", "30", "32", "34", "36"]), ["Indigo"], [img("photo-1473966968600-fa801b869a1a")], {}, ["jeans", "denim"]],
  ["Court Classic Sneakers", "urban-thread", "men", 2799, 4499, S(SHOES), ["Red"], [img("photo-1552902865-b72c031ac5ea")], { isTrending: true }, ["shoes", "sneakers"]],
  ["Scarlet Evening Dress", "nova-woman", "women", 2499, 3999, S(["XS", "S", "M", "L", "XL"]), ["Red"], [img("photo-1539008835657-9e8e9680c956")], { isTrending: true }, ["dress", "evening"]],
  ["Everyday Knit Top", "nova-woman", "women", 1199, 1999, S(["XS", "S", "M", "L", "XL"]), ["Mustard"], [img("photo-1503342217505-b0a15ec3261c")], {}, ["top", "knit"]],
  ["Weekend City Dress", "nova-woman", "women", 1899, 3099, S(["S", "M", "L", "XL"]), ["White"], [img("photo-1469334031218-e382a71b716b")], { isNewArrival: true }, ["dress", "casual"]],
  ["Ivory Flowy Maxi Dress", "balvaure", "women", 2199, 3599, S(["XS", "S", "M", "L"]), ["Ivory"], [img("photo-1515372039744-b8f02a3ae446")], { isBestseller: true }, ["dress", "maxi"]],
  ["Minimal White Summer Outfit", "nova-woman", "women", 1799, 2899, S(["S", "M", "L", "XL"]), ["White"], [img("photo-1496747611176-843222e1e57c")], {}, ["co-ord", "summer"]],
  ["Relaxed Fit Blouse", "nova-woman", "women", 1399, 2299, S(["S", "M", "L", "XL"]), ["Blush"], [img("photo-1524504388940-b1c1722653e1")], { isNewArrival: true }, ["blouse", "top"]],
  ["Block Heel Sandals", "nova-woman", "women", 1999, 3199, S(SHOES), ["Nude"], [img("photo-1543163521-1bf539c55dd2")], { isTrending: true }, ["heels", "sandals"]],
  ["Tiny Canvas Sneakers", "little-steps", "kids", 799, 1299, S(["UK 12", "UK 13", "UK 1", "UK 2"]), ["Assorted"], [img("photo-1604467794349-0b74285de7e7")], { isBestseller: true }, ["kids", "shoes"]],
  ["Newborn Knit Set", "little-steps", "kids", 999, 1599, S(["0-6M", "6-12M", "12-18M"]), ["Cream"], [img("photo-1519689680058-324335c77eba")], { isNewArrival: true }, ["kids", "newborn"]],
  ["Baby Essentials Bundle", "little-steps", "kids", 1499, 2399, S(["0-6M", "6-12M"]), ["Assorted"], [img("photo-1471286174890-9c112ffca5b4")], {}, ["kids", "essentials"]],
  ["Kids Playtime Outfit Set", "little-steps", "kids", 1099, 1799, S(["2-3Y", "4-5Y", "6-7Y", "8-9Y"]), ["Assorted"], [img("photo-1518831959646-742c3a14ebf7")], {}, ["kids", "set"]],
  ["Scandi Bedroom Ensemble", "casa-living", "home-and-living", 12999, 19999, S(["Standard"], 6), ["White"], [img("photo-1567016432779-094069958ea5")], { isTrending: true }, ["furniture", "bedroom"]],
  ["Cloud Comfort Sofa", "casa-living", "home-and-living", 18999, 29999, S(["3-Seater"], 4), ["Grey"], [img("photo-1555041469-a586c61ea9bc")], { isBestseller: true }, ["furniture", "sofa"]],
  ["Reading Corner Armchair & Lamp", "casa-living", "home-and-living", 3499, 5499, S(["Standard"], 18), ["Tan"], [img("photo-1493663284031-b7e3aefcae8e")], {}, ["lighting", "chair"]],
  ["Minimalist Apartment Sofa", "casa-living", "home-and-living", 9999, 15999, S(["2-Seater"], 8), ["White"], [img("photo-1522708323590-d24dbb6b0267")], { isNewArrival: true }, ["furniture", "sofa"]],
  ["Spa Day Ritual Kit", "glowlab", "beauty", 1499, 2399, S(["Kit"], 45), [], [img("photo-1570172619644-dfd03ed5d881")], { isBestseller: true }, ["skincare", "spa"]],
  ["Hydra Boost Moisturiser", "glowlab", "beauty", 799, 1299, S(["50ml"], 70), [], [img("photo-1608248543803-ba4f8c70ae0b")], { isNewArrival: true }, ["skincare", "moisturiser"]],
  ["Pro Vanity Makeup Basics", "glowlab", "beauty", 999, 1699, S(["Set"], 40), [], [img("photo-1522337094846-8a818192de1f")], {}, ["makeup", "vanity"]],
  ["Everyday Lip & Glow Care", "glowlab", "beauty", 549, 899, S(["Set of 3"], 90), [], [img("photo-1598440947619-2c35fc9aa908")], {}, ["beauty", "lipcare"]],
  ["Studio Wireless Headphones", "studio-gear", "studio", 3999, 6499, S(["Standard"], 20), ["White"], [img("photo-1583394838336-acd977736f90"), img("photo-1546435770-a3e426bf472b")], { isTrending: true }, ["audio", "headphones"]],
  ["Minimal Steel Watch", "studio-gear", "studio", 5999, 9499, S(["Standard"], 10), ["Silver"], [img("photo-1523275335684-37898b6baf30")], { isBestseller: true }, ["watch", "steel"]],
  ["FitTrack AMOLED Smartwatch", "studio-gear", "studio", 6999, 10999, S(["Standard"], 14), ["Black"], [img("photo-1546868871-7041f2a55e12")], { isNewArrival: true }, ["watch", "fitness"]],
  ["Boom Smart Speaker", "studio-gear", "studio", 3499, 5499, S(["Standard"], 22), ["Charcoal"], [img("photo-1608043152269-423dbba4e7e1")], {}, ["audio", "speaker"]],
];

async function main() {
  await connectDB();

  const catMap = {};
  for (const c of categories) {
    const doc = await Category.findOneAndUpdate(
      { slug: c.slug },
      { $set: c },
      { upsert: true, new: true }
    );
    catMap[c.slug] = doc._id;
  }
  const brandMap = {};
  for (const b of brands) {
    const doc = await Brand.findOneAndUpdate({ slug: b.slug }, { $set: b }, { upsert: true, new: true });
    brandMap[b.slug] = doc._id;
  }

  let created = 0;
  for (const [name, brandSlug, catSlug, price, originalPrice, sizes, colors, images, flags, tags] of products) {
    const cleanName = name.replace("{f} ", "");
    const sku = cleanName.toUpperCase().replace(/[^A-Z0-9]+/g, "-").slice(0, 32);
    const existing = await Product.findOne({ sku });
    const doc = {
      name: cleanName, sku,
      brand: brandMap[brandSlug], category: catMap[catSlug],
      description: `${cleanName} — premium quality from ${brandSlug.replace(/-/g, " ")}, designed for everyday comfort and style.`,
      images, price, originalPrice, sizes, colors,
      tags, specifications: { Material: "Premium blend", Care: "Machine wash cold", Fit: "Regular" },
      ...flags,
    };
    if (existing) await Product.findByIdAndUpdate(existing._id, doc);
    else { await Product.create(doc); created++; }
  }

  const farFuture = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  await Coupon.findOneAndUpdate(
    { code: "WELCOME10" },
    { $set: { code: "WELCOME10", description: "10% off your first order", type: "percent", value: 10, maxDiscount: 300, minOrderAmount: 499, expiresAt: farFuture, isActive: true } },
    { upsert: true }
  );
  await Coupon.findOneAndUpdate(
    { code: "FLAT200" },
    { $set: { code: "FLAT200", description: "₹200 off orders above ₹1499", type: "flat", value: 200, minOrderAmount: 1499, expiresAt: farFuture, isActive: true } },
    { upsert: true }
  );

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@balvaure.com").toLowerCase();
  if (!(await User.findOne({ email: adminEmail }))) {
    await User.create({
      username: (process.env.SEED_ADMIN_USERNAME || "balvaure.admin").toLowerCase(),
      fullName: "Balvaure Admin",
      email: adminEmail,
      password: process.env.SEED_ADMIN_PASSWORD || "Admin@123",
      role: "admin",
    });
    console.log(`Admin created: ${adminEmail} (change the seeded password immediately)`);
  }

  console.log(`Seed complete: ${created} new products (${products.length} total in catalogue), 2 coupons.`);
  process.exit(0);
}

main().catch((e) => { console.error("Seed failed:", e.message); process.exit(1); });
