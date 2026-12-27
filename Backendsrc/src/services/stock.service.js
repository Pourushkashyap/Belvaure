import { Product } from "../model/Product.js";

/** Restore reserved stock for every item in an order (idempotent per call site:
 *  callers must only invoke this on the transition away from a live status). */
export async function restockOrder(order) {
  for (const item of order.items) {
    if (!item.product) continue;
    const product = await Product.findById(item.product);
    if (!product) continue;
    const size = product.sizes.find((s) => s.label === item.size);
    if (size) size.stock += item.quantity;
    product.soldCount = Math.max(0, (product.soldCount || 0) - item.quantity);
    await product.save();
  }
}
