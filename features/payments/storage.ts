import { isUuid, type PaymentRef } from "@/features/payments/models";

const PAYMENT_KEY = "dl-payment";

/** Guarda só os ids. Valor, status e código Pix sempre voltam da API. */
export function readPaymentRef(): PaymentRef | null {
  if (typeof window === "undefined") return null;
  try {
    const data = JSON.parse(localStorage.getItem(PAYMENT_KEY) || "null") as Record<string, unknown> | null;
    if (isUuid(data?.order_id) && isUuid(data?.transaction_id)) {
      return { orderId: data.order_id, transactionId: data.transaction_id };
    }
  } catch {
    // valor corrompido cai no remove abaixo
  }
  localStorage.removeItem(PAYMENT_KEY);
  return null;
}

export function writePaymentRef(ref: PaymentRef): void {
  localStorage.setItem(PAYMENT_KEY, JSON.stringify({ order_id: ref.orderId, transaction_id: ref.transactionId }));
}

export function clearPaymentRef(): void {
  localStorage.removeItem(PAYMENT_KEY);
}

/** Ids da URL valem só se forem UUID. A API ainda confere o dono do pedido. */
export function refFromParams(order: string | null, transaction: string | null): PaymentRef | null {
  if (isUuid(order) && isUuid(transaction)) return { orderId: order, transactionId: transaction };
  return null;
}

export function paymentPath(ref: PaymentRef): string {
  return `/checkout/payment?order=${encodeURIComponent(ref.orderId)}&txn=${encodeURIComponent(ref.transactionId)}`;
}
