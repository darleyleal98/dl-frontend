import { safeHttps } from "@/shared/security";

/** Valores de `PaymentStatus` na API. */
export const PAYMENT_STATUSES = ["pending", "authorized", "paid", "refused", "cancelled", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Valores de `PaymentMethod` na API. */
export type PaymentMethod = "pix" | "credit_card" | "boleto";

export const TERMINAL_STATUSES: ReadonlySet<PaymentStatus> = new Set(["paid", "refused", "cancelled", "refunded"]);

export type OrderInfo = {
  id: string;
  publicNumber: string;
  paymentStatus: PaymentStatus;
  totalCents: number;
  subtotalCents: number;
  shippingCents: number;
  shippingLabel: string;
  shippingDays: number;
  items: { name: string; label: string; qty: number; totalCents: number }[];
};

export type PaymentInfo = {
  id: string;
  orderId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountCents: number;
  pixCode: string;
  pixQrUrl: string;
  /** `data:image/png;base64,…`, só na resposta de `POST /orders` e de `GET /payments/{id}/pix`. */
  pixQrImage: string;
  pixExpiresAt: string;
  checkoutUrl: string;
};

export type PixCode = { code: string; qrImage: string; expiresAt: string };

export type PaymentRef = { orderId: string; transactionId: string };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && uuid.test(value);
}

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function cents(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function status(value: unknown): PaymentStatus | null {
  return PAYMENT_STATUSES.includes(value as PaymentStatus) ? (value as PaymentStatus) : null;
}

function method(value: unknown): PaymentMethod | null {
  return value === "pix" || value === "credit_card" || value === "boleto" ? value : null;
}

const base64 = /^[A-Za-z0-9+/]+={0,2}$/;

/** PNG em base64 vira `data:` só se for base64 puro e couber em 512 KB. */
export function pixImageSrc(value: unknown): string {
  if (typeof value !== "string") return "";
  const clean = value.replace(/\s+/g, "");
  if (!clean || clean.length > 700_000 || !base64.test(clean)) return "";
  return `data:image/png;base64,${clean}`;
}

function isoDate(value: unknown): string {
  if (typeof value !== "string" || value.length > 40) return "";
  return Number.isNaN(Date.parse(value)) ? "" : value;
}

/** Corpo de `GET /payments/{id}/pix`. */
export function parsePix(value: unknown): PixCode | null {
  const data = record(value);
  const code = text(data?.payload, 1024).trim();
  if (!code) return null;
  return { code, qrImage: pixImageSrc(data?.encoded_image), expiresAt: isoDate(data?.expires_at) };
}

/** Corpo de `GET /payments/{id}` e do bloco `payment` de `POST /orders`. */
export function parsePayment(value: unknown, fallbackOrderId?: string): PaymentInfo | null {
  const data = record(value);
  if (!data) return null;
  const id = data.id ?? data.transaction_id;
  const orderId = data.order_id ?? fallbackOrderId;
  const parsedStatus = status(data.status);
  const parsedMethod = method(data.method);
  if (!isUuid(id) || !isUuid(orderId) || !parsedStatus || !parsedMethod) return null;
  const amount = data.amount_cents === undefined ? 0 : cents(data.amount_cents);
  if (amount === null) return null;
  return {
    id,
    orderId,
    method: parsedMethod,
    status: parsedStatus,
    amountCents: amount,
    pixCode: text(data.pix_copy_paste, 1024).trim(),
    pixQrUrl: safeHttps(text(data.pix_qr_url, 2048)),
    pixQrImage: pixImageSrc(data.pix_qr_code_base64),
    pixExpiresAt: isoDate(data.pix_expires_at),
    checkoutUrl: safeHttps(text(data.checkout_url, 2048)),
  };
}

/** Corpo de `GET /me/orders/{id}` e do bloco `order` de `POST /orders`. */
export function parseOrder(value: unknown): OrderInfo | null {
  const data = record(value);
  if (!data) return null;
  const parsedStatus = status(data.payment_status);
  const total = cents(data.total_cents);
  const subtotal = cents(data.subtotal_cents);
  const shipping = cents(data.shipping_cents);
  if (!isUuid(data.id) || !parsedStatus || total === null || subtotal === null || shipping === null) return null;
  const items = Array.isArray(data.items)
    ? data.items.flatMap((item) => {
        const line = record(item);
        const qty = cents(line?.quantity);
        const lineTotal = cents(line?.line_total_cents);
        if (!line || !qty || lineTotal === null) return [];
        return [{ name: text(line.product_name, 160), label: text(line.variant_label, 160), qty, totalCents: lineTotal }];
      })
    : [];
  return {
    id: data.id,
    publicNumber: text(data.public_number, 32),
    paymentStatus: parsedStatus,
    totalCents: total,
    subtotalCents: subtotal,
    shippingCents: shipping,
    shippingLabel: text(data.shipping_method_label, 80),
    shippingDays: cents(data.shipping_days) ?? 0,
    items,
  };
}

/** Resposta de `POST /orders`: o pedido e a cobrança precisam bater. */
export function parseCreatedOrder(value: unknown): { order: OrderInfo; payment: PaymentInfo } | null {
  const data = record(value);
  const order = parseOrder(data?.order);
  if (!order) return null;
  const payment = parsePayment(data?.payment, order.id);
  if (!payment || payment.orderId !== order.id) return null;
  return { order, payment };
}

export type PaymentView =
  | "waiting"
  | "processing"
  | "approved"
  | "refused"
  | "cancelled"
  | "refunded";

export function paymentView(value: PaymentStatus): PaymentView {
  switch (value) {
    case "pending":
      return "waiting";
    case "authorized":
      return "processing";
    case "paid":
      return "approved";
    case "refused":
      return "refused";
    case "cancelled":
      return "cancelled";
    case "refunded":
      return "refunded";
  }
}

/** Texto de cada estado. A API não separa vencido de cancelado. */
export const viewCopy: Record<PaymentView, { title: string; body: string }> = {
  waiting: {
    title: "Aguardando pagamento",
    body: "Pague com o Pix abaixo. A confirmação aparece aqui.",
  },
  processing: {
    title: "Pagamento em análise",
    body: "O banco ainda está confirmando. A tela atualiza sozinha.",
  },
  approved: {
    title: "Pagamento confirmado",
    body: "Recebemos o pagamento. O pedido segue para preparo.",
  },
  refused: {
    title: "Pagamento recusado",
    body: "O pagamento não foi aprovado. Faça um novo pedido.",
  },
  cancelled: {
    title: "Venceu ou foi cancelado",
    body: "A cobrança não vale mais. Faça um novo pedido.",
  },
  refunded: {
    title: "Pagamento estornado",
    body: "O valor foi devolvido pela forma de pagamento usada.",
  },
};

export const cardWaitingBody = "Pague com o cartão na página de pagamento. A confirmação aparece aqui.";

export const methodLabel: Record<PaymentMethod, string> = {
  pix: "Pix",
  credit_card: "Cartão de crédito",
  boleto: "Boleto",
};
