export const ILLUSTRATIVE_SHIPPING_CENTS = 3200;

export function formatPrice(cents) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function variantLabel(variant) {
  if (!variant?.options) return "";
  return Object.values(variant.options).filter(Boolean).join(", ");
}

export function availabilityLabel(stock) {
  if (!stock) return "Indisponível";
  if (stock <= 2) return "Últimas unidades";
  return "Disponível";
}

export function pieceCount(n) {
  return `${n} ${n === 1 ? "peça" : "peças"}`;
}

export function totals(lines) {
  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);
  const shipping = subtotal > 0 ? ILLUSTRATIVE_SHIPPING_CENTS : 0;
  return { subtotal, shipping, total: subtotal + shipping };
}

export const colorSwatches = {
  Marfim: "#E6DCCB",
  Marinho: "#243044",
  Oliva: "#5E6248",
  Cinza: "#8C867E",
  Nogueira: "#795B43",
  Café: "#3C3028",
};
