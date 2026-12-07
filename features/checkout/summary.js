import { isOnDemand } from "@/features/catalog/queries";
import { variantLabel } from "@/shared/format";

export function leadDaysOf(cart) {
  return cart.reduce((max, line) => {
    if (!isOnDemand(line.variant)) return max;
    return Math.max(max, Number(line.variant.leadDays) || 0);
  }, 0);
}

export function buildSummary(cart, method) {
  const lines = cart.map((line) => ({
    key: `${line.productId}-${line.variantId}`,
    name: line.product.name,
    label: variantLabel(line.variant),
    qty: line.qty,
    total: line.lineTotal,
  }));
  const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
  const shipping = method ? method.priceCents : null;
  return {
    lines,
    subtotal,
    shipping,
    total: subtotal + (shipping || 0),
    method,
  };
}
