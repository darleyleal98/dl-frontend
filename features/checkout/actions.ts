import { canBuy, getProductById, isOnDemand } from "@/features/catalog/queries";
import type { Address, Buyer, Delivery, Payment } from "@/features/checkout/models";
import { quoteShipping, type ShippingMethod } from "@/features/checkout/services";
import { validateAddress, validateBuyer, validateDelivery, validatePaymentMethod } from "@/features/checkout/validate";
import { variantLabel } from "@/shared/format";

type OrderResult =
  | { ok: false; errors: Record<string, string> }
  | {
      ok: true;
      record: {
        lines: { name: string; label: string; qty: number; total: number }[];
        subtotal: number;
        shipping: number;
        total: number;
        city: string;
        state: string;
        methodLabel: string;
        days: number;
      };
    };

export async function registerOrder(
  payload:
    | {
        buyer?: Partial<Buyer>;
        address?: Partial<Address>;
        delivery?: Partial<Delivery>;
        payment?: Partial<Payment>;
        lines?: { productId: string; variantId: string; qty: number }[];
      }
    | null
    | undefined
): Promise<OrderResult> {
  const buyer = payload?.buyer || {};
  const address = payload?.address || {};
  const delivery = payload?.delivery || {};
  const payment = payload?.payment || {};
  const errors: Record<string, string> = {
    ...validateBuyer(buyer),
    ...validateAddress(address),
    ...validateDelivery(delivery),
    ...validatePaymentMethod(payment),
  };

  const lines: { name: string; label: string; qty: number; total: number }[] = [];
  let leadDays = 0;
  for (const line of payload?.lines || []) {
    const product = getProductById(line.productId);
    const variant = product?.variants.find((item) => item.id === line.variantId);
    const qty = Number(line.qty) || 0;
    if (!product || !variant || qty < 1 || !canBuy(variant)) {
      errors.cart = "Uma peça não está disponível.";
      continue;
    }
    if (!isOnDemand(variant) && qty > (variant.stock ?? 0)) {
      errors.cart = "Quantidade indisponível.";
      continue;
    }
    if (isOnDemand(variant)) leadDays = Math.max(leadDays, Number(variant.leadDays) || 0);
    lines.push({
      name: product.name,
      label: variantLabel(variant),
      qty,
      total: variant.price * qty,
    });
  }
  if (!payload?.lines?.length) errors.cart = "A sacola está vazia.";

  let method: ShippingMethod | null = null;
  if (!errors.methodId && !errors.state) {
    try {
      const methods = await quoteShipping({ leadDays });
      method = methods.find((item) => item.id === delivery.methodId) || null;
      if (!method) errors.methodId = "Escolha a entrega.";
    } catch {
      errors.methodId = "Não foi possível consultar a entrega.";
    }
  }

  if (Object.keys(errors).length || !method) return { ok: false, errors };

  const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
  return {
    ok: true,
    record: {
      lines,
      subtotal,
      shipping: method.priceCents,
      total: subtotal + method.priceCents,
      city: String(address.city || "").trim(),
      state: String(address.state || ""),
      methodLabel: method.label,
      days: method.days,
    },
  };
}
