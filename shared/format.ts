import type { Variant } from "@/features/catalog/types";

export const ILLUSTRATIVE_SHIPPING_CENTS = 3200;

export function formatPrice(cents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function variantLabel(variant: Pick<Variant, "options"> | null | undefined) {
  if (!variant?.options) return "";
  return Object.values(variant.options).filter(Boolean).join(", ");
}

export function availabilityLabel(variantOrStock: Variant | number | null | undefined) {
  if (variantOrStock && typeof variantOrStock === "object") {
    if (variantOrStock.stockMode === "sob_demanda") {
      return variantOrStock.leadDays
        ? `Sob encomenda. ${variantOrStock.leadDays} dias.`
        : "Sob encomenda.";
    }
    return stockText(variantOrStock.stock);
  }
  return stockText(variantOrStock);
}

function stockText(stock: number | null | undefined) {
  if (!stock) return "Indisponível";
  return "Disponível na Darley Leal.";
}

export function totals(lines: { lineTotal: number }[]) {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const shipping = subtotal > 0 ? ILLUSTRATIVE_SHIPPING_CENTS : 0;
  return { subtotal, shipping, total: subtotal + shipping };
}

export const colorSwatches: Record<string, string> = {
  Marfim: "#E6DCCB",
  Marinho: "#243044",
  Oliva: "#5E6248",
  Cinza: "#8C867E",
  Nogueira: "#795B43",
  Café: "#3C3028",
};
