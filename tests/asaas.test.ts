import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  paymentAdminError,
  parseAdminOrders,
  parseAdminTransaction,
  parseRefundAmount,
  refundTransaction,
  syncTransaction,
} from "@/features/admin/payments";
import { isSuperadminRole } from "@/features/admin/access";
import { PaymentStep } from "@/features/checkout/components/CheckoutFields";
import { maskCpf } from "@/features/checkout/masks";
import { emptyCheckout } from "@/features/checkout/models";
import { isValidCpf, validateBuyer } from "@/features/checkout/validate";
import {
  fetchPix,
  orderBody,
  placeOrder,
  resolveServerItems,
  toFlowError,
  type PlaceOrderInput,
} from "@/features/payments/api";
import { PixPanel } from "@/features/payments/components/PixPanel";
import { cardWaitingBody, parsePayment, parsePix, pixImageSrc, viewCopy } from "@/features/payments/models";
import { english } from "@/features/shell/messages";
import { ApiError } from "@/shared/api/client";
import { clearSession, persistAuth } from "@/shared/api/storage";

const ORDER = "11111111-1111-4111-8111-111111111111";
const TXN = "22222222-2222-4222-8222-222222222222";
const VARIANT = "44444444-4444-4444-8444-444444444444";
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

const input: PlaceOrderInput = {
  buyer: { name: "Ana Lima", email: "ana@example.com", phone: "(11) 98765-4321", cpf: "529.982.247-25" },
  address: {
    postalCode: "01310-100",
    street: "Rua Augusta",
    number: "10",
    complement: "",
    district: "Consolação",
    city: "São Paulo",
    state: "SP",
  },
  shippingMethodId: "standard",
  method: "credit_card",
  items: [{ variant_id: VARIANT, quantity: 1 }],
};

function login() {
  persistAuth({
    access_token: "a1",
    refresh_token: "r1",
    token_type: "bearer",
    expires_in: 3600,
    user: {
      id: "u1",
      email: "ana@example.com",
      full_name: "Ana Lima",
      phone: null,
      locale: "pt-BR",
      role: "customer",
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  });
}

const apiError = (status: number, code: string) =>
  Response.json({ error: { code, message: "texto do provedor http://x", request_id: "r" } }, { status });

function stub(route: (url: string, init?: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url: String(url), init });
      return route(String(url), init);
    }),
  );
  return calls;
}

const apiErr = (status: number, code: string) => new ApiError(status, { error: { code, message: "x" } }, "x");

afterEach(() => {
  clearSession();
  vi.unstubAllGlobals();
});

describe("CPF do comprador", () => {
  it("aceita CPF com ou sem pontuação e recusa dígito errado", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("529.982.247-24")).toBe(false);
    expect(isValidCpf("111.111.111-11")).toBe(false);
    expect(isValidCpf("1234")).toBe(false);
    expect(maskCpf("52998224725")).toBe("529.982.247-25");
  });

  it("só exige CPF quando a cobrança é pela API", () => {
    const buyer = { name: "Ana Lima", email: "ana@example.com", phone: "(11) 98765-4321", cpf: "" };
    expect(validateBuyer(buyer).cpf).toBeUndefined();
    expect(validateBuyer(buyer, { requireCpf: true }).cpf).toBe("Informe um CPF válido.");
  });

  it("envia o CPF só com números, sem valor, status nem parcelas", () => {
    const body = orderBody(input);
    expect(body.buyer.cpf).toBe("52998224725");
    expect(body.payment_method).toBe("credit_card");
    expect(JSON.stringify(body)).not.toMatch(/amount|cents|status|installments|card_number|cvv/i);
    expect(orderBody({ ...input, buyer: { ...input.buyer, cpf: "" } }).buyer.cpf).toBeUndefined();
  });
});

describe("resposta da cobrança", () => {
  it("Pix vira imagem data: com validade; cartão traz a página de pagamento", () => {
    const pix = parsePayment(
      {
        transaction_id: TXN,
        status: "pending",
        method: "pix",
        pix_copy_paste: "000201PIX",
        pix_qr_code_base64: PNG,
        pix_expires_at: "2026-12-11T23:59:59-03:00",
        checkout_url: null,
      },
      ORDER,
    );
    expect(pix?.pixQrImage).toBe(`data:image/png;base64,${PNG}`);
    expect(pix?.pixExpiresAt).toBe("2026-12-11T23:59:59-03:00");
    const card = parsePayment(
      { transaction_id: TXN, status: "pending", method: "credit_card", checkout_url: "https://www.asaas.com/i/abc" },
      ORDER,
    );
    expect(card?.checkoutUrl).toBe("https://www.asaas.com/i/abc");
    expect(card?.pixQrImage).toBe("");
  });

  it("recusa base64 malformado e página de pagamento sem https", () => {
    expect(pixImageSrc('"><script>')).toBe("");
    expect(pixImageSrc("a".repeat(800_000))).toBe("");
    const bad = parsePayment(
      { transaction_id: TXN, status: "pending", method: "credit_card", checkout_url: "javascript:alert(1)" },
      ORDER,
    );
    expect(bad?.checkoutUrl).toBe("");
  });

  it("lê GET /payments/{id}/pix e trata 409 pix_unavailable", async () => {
    expect(parsePix({ payload: "000201PIX", encoded_image: PNG, expires_at: "2026-12-11T23:59:59-03:00" })).toEqual({
      code: "000201PIX",
      qrImage: `data:image/png;base64,${PNG}`,
      expiresAt: "2026-12-11T23:59:59-03:00",
    });
    expect(parsePix({ payload: "", encoded_image: PNG })).toBeNull();
    login();
    const calls = stub(() => Response.json({ payload: "000201PIX", encoded_image: null, expires_at: null }));
    expect((await fetchPix(TXN))?.code).toBe("000201PIX");
    expect(new URL(calls[0].url).pathname).toMatch(new RegExp(`/payments/${TXN}/pix$`));
    stub(() => apiError(409, "pix_unavailable"));
    expect(await fetchPix(TXN)).toBeNull();
  });

  it("mostra QR Code em base64 e a validade", () => {
    const html = renderToStaticMarkup(
      createElement(PixPanel, {
        code: "000201PIX",
        qrSrc: `data:image/png;base64,${PNG}`,
        expiresAt: "2026-12-11T23:59:59-03:00",
      }),
    );
    expect(html).toContain('src="data:image/png;base64,');
    expect(html).toContain("Válido até");
  });

  it("textos dos quatro status do contrato", () => {
    expect(viewCopy.waiting.title).toBe("Aguardando pagamento");
    expect(viewCopy.approved.title).toBe("Pagamento confirmado");
    expect(viewCopy.cancelled.title).toBe("Venceu ou foi cancelado");
    expect(viewCopy.refunded.title).toBe("Pagamento estornado");
    expect(english[cardWaitingBody]).toBeTruthy();
  });

  it("cartão não mostra campo de cartão no site", () => {
    const html = renderToStaticMarkup(
      createElement(PaymentStep, {
        payment: { ...emptyCheckout().payment, method: "credit_card" },
        errors: {},
        charge: null,
        onChange: () => {},
        methods: [
          ["pix", "Pix"],
          ["credit_card", "Cartão de crédito"],
        ],
        totalCents: 21800,
      }),
    );
    expect(html).toContain("Cartão de crédito");
    expect(html).not.toContain("cardNumber");
    expect(html).toContain("página de pagamento");
  });
});

describe("Pix sem QR Code no provedor de testes", () => {
  it("usa o copia e cola da cobrança quando a API não gera o QR Code", async () => {
    login();
    stub(() => apiError(422, "payment_operation_unsupported"));
    expect(await fetchPix(TXN)).toBeNull();
  });
});

describe("catálogo da API no checkout", () => {
  it("lê a peça com o token e trata peça ausente como indisponível", async () => {
    login();
    const calls = stub(() => apiError(404, "not_found"));
    await expect(resolveServerItems([{ productId: "amber-wood", variantId: "150-ml", qty: 1 }])).rejects.toMatchObject({
      kind: "unavailable",
      message: "Uma peça não está disponível para pagamento online.",
    });
    const headers = new Headers(calls[0].init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer a1");
  });
});

describe("erros de POST /orders", () => {
  const cases: [number, string, string, string | undefined][] = [
    [422, "cpf_required", "Informe um CPF válido.", "cpf"],
    [422, "installments_unavailable", "Parcelamento indisponível. Pague à vista.", "method"],
    [422, "payment_method_unavailable", "Esta forma de pagamento está indisponível. Escolha outra.", "method"],
    [422, "payment_provider_rejected", "O pagamento foi recusado. Revise os dados e tente de novo.", "method"],
    [422, "buyer_invalid", "Os dados do comprador foram recusados. Revise nome, CPF e telefone.", "cpf"],
    [409, "stock_unavailable", "Uma peça acabou. Revise a sacola.", "cart"],
    [409, "pix_unavailable", "Não há Pix pendente para este pedido.", undefined],
    [503, "payment_provider_unavailable", "Pagamento indisponível agora. Tente mais tarde.", undefined],
  ];

  it.each(cases)("%i %s", async (status, code, message, field) => {
    login();
    stub((url) => (url.endsWith("/orders") ? apiError(status, code) : Response.json({ ok: true })));
    const error = await placeOrder(input, "key").catch((reason) => reason);
    expect(error).toMatchObject({ message, field });
    expect(error.message).not.toMatch(/http|provedor/);
    expect(english[message]).toBeTruthy();
  });

  it("código desconhecido cai na mensagem por status", () => {
    expect(toFlowError(apiErr(409, "outro")).message).toBe("Este pedido mudou. Revise e conclua de novo.");
  });
});

describe("painel de pagamentos", () => {
  it("lê pedidos e a transação do admin com tarifa e líquido", () => {
    expect(
      parseAdminOrders({
        items: [{ id: ORDER, public_number: "DL-1", status: "registered", payment_status: "pending", total_cents: 100 }],
        total: 1,
      }),
    ).toEqual({
      orders: [
        { id: ORDER, publicNumber: "DL-1", status: "registered", paymentStatus: "pending", totalCents: 100, createdAt: "" },
      ],
      total: 1,
    });
    const txn = parseAdminTransaction({
      outcome: "applied",
      transaction: {
        id: TXN,
        order_id: ORDER,
        method: "pix",
        status: "paid",
        amount_cents: 12300,
        fee_cents: 99,
        net_amount_cents: 12201,
        refunded_amount_cents: 0,
      },
    });
    expect(txn).toMatchObject({ status: "paid", feeCents: 99, netCents: 12201 });
  });

  it("valor de estorno em reais vira centavos; vazio estorna o restante", () => {
    expect(parseRefundAmount("23,00")).toBe(2300);
    expect(parseRefundAmount("R$ 12.5")).toBe(1250);
    expect(parseRefundAmount("")).toBeUndefined();
    expect(parseRefundAmount("0")).toBeNull();
    expect(parseRefundAmount("abc")).toBeNull();
  });

  it("sincroniza e estorna pelas rotas de admin", async () => {
    login();
    const transaction = { id: TXN, order_id: ORDER, method: "pix", status: "paid", amount_cents: 2300 };
    const calls = stub(() => Response.json({ outcome: "applied", transaction }));
    await syncTransaction(TXN);
    await refundTransaction(TXN, "Peça devolvida", 2300);
    await refundTransaction(TXN, "Pedido inteiro");
    expect(calls.map((call) => `${call.init?.method} ${new URL(call.url).pathname.replace(/^.*\/api\/v1/, "")}`)).toEqual([
      `POST /admin/payments/transactions/${TXN}/sync`,
      `POST /admin/payments/transactions/${TXN}/refund`,
      `POST /admin/payments/transactions/${TXN}/refund`,
    ]);
    expect(JSON.parse(String(calls[1].init?.body))).toEqual({ amount_cents: 2300, reason: "Peça devolvida" });
    expect(JSON.parse(String(calls[2].init?.body))).toEqual({ reason: "Pedido inteiro" });
  });

  it("erros do admin viram texto curto e só superadmin estorna", () => {
    expect(paymentAdminError(apiErr(422, "payment_cancel_refused"))).toBe(
      "O provedor não deixou cancelar. A cobrança pode já estar paga.",
    );
    expect(paymentAdminError(apiErr(409, "order_paid"))).toBe("Pedido pago. Faça o estorno do pagamento.");
    expect(isSuperadminRole("superadmin")).toBe(true);
    expect(isSuperadminRole("admin")).toBe(false);
  });
});
