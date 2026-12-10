import { describe, expect, it } from "vitest";
import { registerOrder } from "@/features/checkout/actions";
import { maskCard, maskExpiry, maskPhone, maskPostalCode, onlyDigits } from "@/features/checkout/masks";
import { emptyCheckout } from "@/features/checkout/models";
import { quoteShipping, submitPayment } from "@/features/checkout/services";
import { buildSummary } from "@/features/checkout/summary";
import { validatePayment, validateStep } from "@/features/checkout/validate";
import { getProduct } from "@/features/catalog/queries";
import { ILLUSTRATIVE_SHIPPING_CENTS } from "@/shared/format";

const buyer = { name: "Ana Lima", email: "ana@example.com", phone: "11987654321" };
const address = {
  postalCode: "01310100",
  street: "Rua Augusta",
  number: "100",
  complement: "",
  district: "Consolação",
  city: "São Paulo",
  state: "SP",
};

describe("checkout", () => {
  it("mascara CEP, telefone, cartão e validade", () => {
    expect(maskPostalCode("013101000")).toBe("01310-100");
    expect(maskPhone("11987654321")).toBe("(11) 98765-4321");
    expect(maskCard("4111111111111111")).toBe("4111 1111 1111 1111");
    expect(maskExpiry("0828")).toBe("08/28");
    expect(onlyDigits("R$ 32,00")).toBe("3200");
  });

  it("recusa cartão curto e nome de uma palavra", () => {
    const checkout = emptyCheckout();
    checkout.buyer = { name: "Ana", email: "ana", phone: "123" };
    expect(validateStep("buyer", checkout).name).toBeTruthy();
    checkout.payment = {
      method: "card",
      cardNumber: "4111",
      holder: "",
      expiry: "13/28",
      code: "1",
    };
    const errors = validatePayment(checkout.payment);
    expect(errors.cardNumber).toBeTruthy();
    expect(errors.expiry).toBeTruthy();
    expect(errors.code).toBeTruthy();
  });

  it("fecha o pedido pelo preço do catálogo e sem dado de cartão", async () => {
    const product = getProduct("amber-wood")!;
    const result = await registerOrder({
      buyer,
      address,
      delivery: { methodId: "standard" },
      payment: { method: "card", cardNumber: "4111111111111111", holder: "ANA LIMA", expiry: "08/28", code: "123" },
      lines: [{ productId: product.id, variantId: "150-ml", qty: 2 }],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.record.subtotal).toBe(18600 * 2);
    expect(result.record.shipping).toBe(ILLUSTRATIVE_SHIPPING_CENTS);
    expect(result.record.total).toBe(18600 * 2 + ILLUSTRATIVE_SHIPPING_CENTS);
    expect(result.record).not.toHaveProperty("cardNumber");
    expect(JSON.stringify(result.record)).not.toContain("4111");
  });

  it("recusa quantidade acima do estoque e soma o prazo da peça sob demanda", async () => {
    const blocked = await registerOrder({
      buyer,
      address,
      delivery: { methodId: "standard" },
      payment: { method: "pix" },
      lines: [{ productId: "amber-wood", variantId: "150-ml", qty: 99 }],
    });
    expect(blocked.ok).toBe(false);

    const methods = await quoteShipping({ leadDays: 5 });
    expect(methods[0]?.days).toBe(10);
    const made = await registerOrder({
      buyer,
      address,
      delivery: { methodId: "standard" },
      payment: { method: "boleto" },
      lines: [{ productId: "vetiver", variantId: "90-ml", qty: 1 }],
    });
    expect(made.ok).toBe(true);
    if (made.ok) expect(made.record.days).toBe(10);
  });

  it("não envia pagamento enquanto a rota está vazia", async () => {
    expect(await submitPayment({ method: "card", cardNumber: "4111111111111111", code: "123" })).toBeNull();
    const summary = buildSummary([], null);
    expect(summary.total).toBe(0);
    expect(summary.shipping).toBeNull();
  });
});
