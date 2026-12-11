import { friendlyAdminError } from "@/features/admin/errors";
import { isUuid, PAYMENT_STATUSES, type PaymentStatus } from "@/features/payments/models";
import { ApiError, apiFetch } from "@/shared/api/client";

export type AdminOrder = {
  id: string;
  publicNumber: string;
  status: string;
  paymentStatus: PaymentStatus | "";
  totalCents: number;
  createdAt: string;
};

export type AdminTransaction = {
  id: string;
  orderId: string;
  method: string;
  status: PaymentStatus | "";
  amountCents: number;
  refundedCents: number;
  feeCents: number | null;
  netCents: number | null;
  providerStatus: string;
  syncedAt: string;
};

export const WEBHOOK_OUTCOMES = ["provider_error", "late_payment_needs_refund", "unknown_charge"] as const;
export type WebhookOutcome = (typeof WEBHOOK_OUTCOMES)[number];

/** Só estes resultados aceitam `POST /admin/payments/webhook-events/{id}/reprocess`. */
export const REPROCESSABLE: ReadonlySet<string> = new Set(["provider_error", "unknown_charge"]);

export type WebhookEvent = {
  id: string;
  eventType: string;
  outcome: string;
  attempts: number;
  receivedAt: string;
};

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function text(value: unknown, max = 80): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function cents(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function status(value: unknown): PaymentStatus | "" {
  return PAYMENT_STATUSES.includes(value as PaymentStatus) ? (value as PaymentStatus) : "";
}

function items(value: unknown): unknown[] {
  const data = record(value);
  return Array.isArray(data?.items) ? data.items : [];
}

export function parseAdminOrders(value: unknown): { orders: AdminOrder[]; total: number } {
  const orders = items(value).flatMap((item) => {
    const data = record(item);
    if (!data || !isUuid(data.id)) return [];
    return [
      {
        id: data.id,
        publicNumber: text(data.public_number, 32),
        status: text(data.status, 32),
        paymentStatus: status(data.payment_status),
        totalCents: cents(data.total_cents) ?? 0,
        createdAt: text(data.created_at, 40),
      },
    ];
  });
  return { orders, total: cents(record(value)?.total) ?? orders.length };
}

export function parseAdminTransaction(value: unknown): AdminTransaction | null {
  const data = record(record(value)?.transaction) || record(value);
  if (!data || !isUuid(data.id) || !isUuid(data.order_id)) return null;
  return {
    id: data.id,
    orderId: data.order_id,
    method: text(data.method, 20),
    status: status(data.status),
    amountCents: cents(data.amount_cents) ?? 0,
    refundedCents: cents(data.refunded_amount_cents) ?? 0,
    feeCents: cents(data.fee_cents),
    netCents: cents(data.net_amount_cents),
    providerStatus: text(data.provider_status, 40),
    syncedAt: text(data.last_synced_at, 40),
  };
}

export function parseWebhookEvents(value: unknown): WebhookEvent[] {
  return items(value).flatMap((item) => {
    const data = record(item);
    if (!data || !isUuid(data.id)) return [];
    return [
      {
        id: data.id,
        eventType: text(data.event_type, 60),
        outcome: text(data.outcome, 40),
        attempts: cents(data.attempts) ?? 0,
        receivedAt: text(data.received_at, 40),
      },
    ];
  });
}

export async function fetchAdminOrders(page = 1) {
  return parseAdminOrders(await apiFetch<unknown>(`/admin/orders?page=${page}&page_size=20`));
}

/** Cancela o pedido; a API cancela a cobrança no provedor antes. */
export async function cancelAdminOrder(orderId: string) {
  await apiFetch(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    body: { status: "cancelled" },
  });
}

function transaction(value: unknown): AdminTransaction {
  const parsed = parseAdminTransaction(value);
  if (!parsed) throw new Error("Não foi possível ler o pagamento.");
  return parsed;
}

export async function syncTransaction(transactionId: string) {
  return transaction(
    await apiFetch<unknown>(`/admin/payments/transactions/${encodeURIComponent(transactionId)}/sync`, { method: "POST" }),
  );
}

/** Sem `amountCents`, a API estorna o valor restante. */
export async function refundTransaction(transactionId: string, reason: string, amountCents?: number) {
  return transaction(
    await apiFetch<unknown>(`/admin/payments/transactions/${encodeURIComponent(transactionId)}/refund`, {
      method: "POST",
      body: amountCents ? { amount_cents: amountCents, reason } : { reason },
    }),
  );
}

export async function fetchWebhookEvents(outcome: WebhookOutcome) {
  return parseWebhookEvents(
    await apiFetch<unknown>(`/admin/payments/webhook-events?outcome=${encodeURIComponent(outcome)}&page=1&page_size=50`),
  );
}

export async function reprocessWebhookEvent(eventId: string) {
  return transaction(
    await apiFetch<unknown>(`/admin/payments/webhook-events/${encodeURIComponent(eventId)}/reprocess`, { method: "POST" }),
  );
}

/** "12,30" ou "12.30" em centavos. Vazio vira `undefined` (estorno do restante); inválido vira `null`. */
export function parseRefundAmount(value: string): number | undefined | null {
  const clean = value.trim().replace(/\s|R\$/g, "");
  if (!clean) return undefined;
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(clean)) return null;
  const amount = Math.round(Number(clean.replace(",", ".")) * 100);
  return amount > 0 ? amount : null;
}

const CODE_MESSAGES: Record<string, string> = {
  payment_cancel_refused: "O provedor não deixou cancelar. A cobrança pode já estar paga.",
  order_paid: "Pedido pago. Faça o estorno do pagamento.",
  invalid_status_transition: "Este pedido não pode ser cancelado.",
  payment_not_refundable: "Só um pagamento pago pode ser estornado.",
  refund_amount_invalid: "Valor de estorno inválido.",
  refund_installment_unsupported: "Estorno de parcelamento é feito no painel do provedor.",
  payment_refund_refused: "O provedor recusou o estorno.",
  event_not_reprocessable: "Este evento já foi processado.",
  payment_sync_unsupported: "O provedor atual não permite consulta.",
  payment_provider_unavailable: "Pagamento indisponível agora. Tente mais tarde.",
};

export function paymentAdminError(error: unknown): string {
  if (error instanceof ApiError) {
    const known = CODE_MESSAGES[error.code];
    if (known) return known;
    if (error.status === 404) return "Não encontrado.";
    if (error.status === 503) return CODE_MESSAGES.payment_provider_unavailable;
  }
  if (error instanceof Error && error.message === "Não foi possível ler o pagamento.") return error.message;
  return friendlyAdminError(error);
}
