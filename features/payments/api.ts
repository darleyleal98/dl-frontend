import { getProductById } from "@/features/catalog/queries";
import type { CartLine } from "@/features/catalog/types";
import type { Address, Buyer } from "@/features/checkout/models";
import { onlyDigits } from "@/features/checkout/masks";
import type { ShippingMethod } from "@/features/checkout/services";
import {
  isUuid,
  parseCreatedOrder,
  parseOrder,
  parsePayment,
  parsePix,
  type OrderInfo,
  type PaymentInfo,
  type PaymentMethod,
  type PixCode,
} from "@/features/payments/models";
import { ApiError, apiFetch } from "@/shared/api/client";

export type ServerItem = { variant_id: string; quantity: number };

export class PaymentFlowError extends Error {
  kind: "unavailable" | "invalid" | "session" | "not_found" | "busy" | "offline" | "failed";
  /** Campo do checkout que a pessoa precisa corrigir. */
  field?: "cpf" | "method" | "methodId" | "cart";

  constructor(kind: PaymentFlowError["kind"], message: string, field?: PaymentFlowError["field"]) {
    super(message);
    this.name = "PaymentFlowError";
    this.kind = kind;
    this.field = field;
  }
}

/** Chave de comparação de variantes: ignora maiúsculas, espaços e a ordem das opções. */
export function normalizeOptions(options: Record<string, unknown>): string {
  return Object.entries(options)
    .map(([key, value]) => `${key.trim().toLowerCase()}=${String(value).replace(/\s+/g, "").toLowerCase()}`)
    .sort()
    .join("&");
}

const productCache = new Map<string, { id: string; key: string; canBuy: boolean }[]>();

async function serverVariants(slug: string) {
  const cached = productCache.get(slug);
  if (cached) return cached;
  const data = await apiFetch<{ variants?: unknown }>(`/products/${encodeURIComponent(slug)}`);
  const variants = Array.isArray(data?.variants)
    ? data.variants.flatMap((item) => {
        const variant = item as { id?: unknown; options?: unknown; can_buy?: unknown };
        if (!isUuid(variant.id) || !variant.options || typeof variant.options !== "object") return [];
        return [{ id: variant.id, key: normalizeOptions(variant.options as Record<string, unknown>), canBuy: variant.can_buy === true }];
      })
    : [];
  productCache.set(slug, variants);
  return variants;
}

export type CartCheck = { items: ServerItem[]; missing: CartLine[] };

/**
 * A API só conhece variantes por UUID. Casa cada linha da sacola pelo UUID da variante e, na falta dele, pelas opções.
 * `missing` lista as linhas sem variante comprável na API. Sessão, rede e 5xx lançam `PaymentFlowError`.
 */
export async function checkServerItems(cart: CartLine[]): Promise<CartCheck> {
  const checked = await Promise.all(
    cart.map(async (line) => {
      const product = getProductById(line.productId);
      const variant = product?.variants.find((item) => item.id === line.variantId);
      if (!product || !variant) return { line, match: undefined };
      try {
        const variants = await serverVariants(product.slug);
        const match =
          variants.find((item) => item.id === variant.id) ||
          variants.find((item) => item.key === normalizeOptions(variant.options));
        return { line, match: match?.canBuy ? match : undefined };
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return { line, match: undefined };
        throw toFlowError(error);
      }
    }),
  );
  const result: CartCheck = { items: [], missing: [] };
  for (const { line, match } of checked) {
    if (match) result.items.push({ variant_id: match.id, quantity: Math.min(99, Math.max(1, Math.trunc(line.qty))) });
    else result.missing.push(line);
  }
  return result;
}

export async function resolveServerItems(cart: CartLine[]): Promise<ServerItem[]> {
  if (!cart.length) throw new PaymentFlowError("invalid", "A sacola está vazia.");
  const { items, missing } = await checkServerItems(cart);
  if (missing.length) {
    throw new PaymentFlowError("unavailable", "Uma peça não está disponível para pagamento online.", "cart");
  }
  return items;
}

/** `POST /shipping/quote`: o id do método precisa ser o que a API recota em `POST /orders`. */
export async function quoteServerShipping(postalCode: string, items: ServerItem[]): Promise<ShippingMethod[]> {
  try {
    const data = await apiFetch<{ methods?: unknown }>("/shipping/quote", {
      method: "POST",
      body: { postal_code: onlyDigits(postalCode), items },
    });
    const methods = Array.isArray(data?.methods)
      ? data.methods.flatMap((item) => {
          const method = item as { id?: unknown; label?: unknown; days?: unknown; price_cents?: unknown };
          const price = method.price_cents;
          if (typeof method.id !== "string" || typeof method.label !== "string") return [];
          if (typeof price !== "number" || !Number.isSafeInteger(price) || price < 0) return [];
          return [{ id: method.id, label: method.label, days: Number(method.days) || 0, priceCents: price }];
        })
      : [];
    if (!methods.length) throw new PaymentFlowError("unavailable", "Não foi possível consultar a entrega.");
    return methods;
  } catch (error) {
    throw toFlowError(error);
  }
}

/** A sacola do servidor é a que `POST /orders` cobra. Ela recebe as mesmas linhas da tela. */
async function syncServerCart(items: ServerItem[]): Promise<void> {
  await apiFetch("/cart", { method: "DELETE" });
  for (const item of items) {
    await apiFetch("/cart/items", { method: "POST", body: item });
  }
}

export type PlaceOrderInput = {
  buyer: Buyer;
  address: Address;
  shippingMethodId: string;
  method: PaymentMethod;
  items: ServerItem[];
};

/** Corpo sem preço, frete, status nem total: a API calcula tudo e recusa campo extra com 422. */
export function orderBody(input: Omit<PlaceOrderInput, "items">) {
  const cpf = onlyDigits(input.buyer.cpf);
  return {
    buyer: {
      full_name: input.buyer.name.trim(),
      email: input.buyer.email.trim().toLowerCase(),
      phone: input.buyer.phone.trim() || undefined,
      cpf: cpf || undefined,
    },
    address: {
      postal_code: onlyDigits(input.address.postalCode),
      street: input.address.street.trim(),
      number: input.address.number.trim(),
      complement: input.address.complement.trim() || undefined,
      district: input.address.district.trim(),
      city: input.address.city.trim(),
      state: input.address.state,
      country: "BR",
    },
    shipping_method_id: input.shippingMethodId,
    payment_method: input.method,
  };
}

/**
 * Cria o pedido e a cobrança. A mesma `idempotencyKey` com o mesmo corpo devolve o mesmo pedido,
 * então repetir depois de uma queda de rede não gera segunda cobrança.
 */
export async function placeOrder(
  input: PlaceOrderInput,
  idempotencyKey: string,
): Promise<{ order: OrderInfo; payment: PaymentInfo }> {
  try {
    await syncServerCart(input.items);
    const data = await apiFetch<unknown>("/orders", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: orderBody(input),
    });
    const created = parseCreatedOrder(data);
    if (!created) throw new PaymentFlowError("invalid", "Não foi possível confirmar o pedido. Veja o status antes de tentar de novo.");
    return created;
  } catch (error) {
    throw toFlowError(error);
  }
}

export async function fetchPayment(transactionId: string): Promise<PaymentInfo> {
  try {
    const payment = parsePayment(await apiFetch<unknown>(`/payments/${encodeURIComponent(transactionId)}`));
    if (!payment || payment.id !== transactionId) {
      throw new PaymentFlowError("invalid", "Não foi possível ler o pagamento.");
    }
    return payment;
  } catch (error) {
    throw toFlowError(error);
  }
}

/** QR Code e copia e cola atuais. `null` quando a transação não tem Pix pendente (409 `pix_unavailable`). */
export async function fetchPix(transactionId: string): Promise<PixCode | null> {
  try {
    return parsePix(await apiFetch<unknown>(`/payments/${encodeURIComponent(transactionId)}/pix`));
  } catch (error) {
    if (error instanceof ApiError && (error.code === "pix_unavailable" || error.code === "payment_operation_unsupported")) {
      return null;
    }
    throw toFlowError(error);
  }
}

export async function fetchOrder(orderId: string): Promise<OrderInfo> {
  try {
    const order = parseOrder(await apiFetch<unknown>(`/me/orders/${encodeURIComponent(orderId)}`));
    if (!order || order.id !== orderId) throw new PaymentFlowError("invalid", "Não foi possível ler o pedido.");
    return order;
  } catch (error) {
    throw toFlowError(error);
  }
}

/** `error.code` de `POST /orders` e de `/payments`, com a mensagem e o campo a corrigir. */
const CODE_ERRORS: Record<string, [PaymentFlowError["kind"], string, PaymentFlowError["field"]?]> = {
  cpf_required: ["invalid", "Informe um CPF válido.", "cpf"],
  buyer_invalid: ["invalid", "Os dados do comprador foram recusados. Revise nome, CPF e telefone.", "cpf"],
  installments_unavailable: ["invalid", "Parcelamento indisponível. Pague à vista.", "method"],
  payment_method_unavailable: ["unavailable", "Esta forma de pagamento está indisponível. Escolha outra.", "method"],
  payment_provider_rejected: ["failed", "O pagamento foi recusado. Revise os dados e tente de novo.", "method"],
  payment_provider_unavailable: ["unavailable", "Pagamento indisponível agora. Tente mais tarde."],
  payment_provider_unconfigured: ["unavailable", "Pagamento indisponível agora. Tente mais tarde."],
  stock_unavailable: ["unavailable", "Uma peça acabou. Revise a sacola.", "cart"],
  insufficient_stock: ["unavailable", "Uma peça acabou. Revise a sacola.", "cart"],
  cart_empty: ["unavailable", "Uma peça não está disponível.", "cart"],
  cart_invalid: ["unavailable", "Uma peça não está disponível.", "cart"],
  shipping_unavailable: ["unavailable", "Escolha a entrega de novo.", "methodId"],
  pix_unavailable: ["unavailable", "Não há Pix pendente para este pedido."],
};

/** Mensagem curta para a tela. Nunca repassa texto técnico da API. */
export function toFlowError(error: unknown): PaymentFlowError {
  if (error instanceof PaymentFlowError) return error;
  if (error instanceof ApiError) {
    const known = CODE_ERRORS[error.code];
    if (known) return new PaymentFlowError(known[0], known[1], known[2]);
    if (error.status === 401) return new PaymentFlowError("session", "Sua sessão expirou. Entre de novo.");
    if (error.status === 403 || error.status === 404) return new PaymentFlowError("not_found", "Pedido não encontrado.");
    if (error.status === 409) {
      return new PaymentFlowError("busy", "Este pedido mudou. Revise e conclua de novo.");
    }
    if (error.status === 429) return new PaymentFlowError("busy", "Muitas tentativas. Aguarde um momento e tente de novo.");
    if (error.status === 503) return new PaymentFlowError("unavailable", "Pagamento indisponível agora. Tente mais tarde.");
    if (error.status >= 500) return new PaymentFlowError("offline", "A loja não respondeu. Tente de novo em instantes.");
    return new PaymentFlowError("failed", "Não foi possível concluir o pagamento.");
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return new PaymentFlowError("offline", "Sem conexão. Verifique a rede.");
  }
  return new PaymentFlowError("offline", "A loja não respondeu. Tente de novo em instantes.");
}
