import type { PaymentMethod } from "@/features/payments/models";

/**
 * Formas cobradas pela API. O Pix devolve o código na criação; o cartão devolve
 * `checkout_url`, a página hospedada onde o cartão é digitado.
 */
const SUPPORTED: readonly PaymentMethod[] = ["pix", "credit_card"];

/** `NEXT_PUBLIC_PAYMENT_METHODS`, separado por vírgula. Vazio mantém o checkout sem cobrança. */
export function enabledPaymentMethods(raw = process.env.NEXT_PUBLIC_PAYMENT_METHODS): PaymentMethod[] {
  const wanted = String(raw || "")
    .split(",")
    .map((item) => item.trim().toLowerCase());
  return SUPPORTED.filter((method) => wanted.includes(method));
}

export function paymentsLive(raw?: string): boolean {
  return enabledPaymentMethods(raw).length > 0;
}
