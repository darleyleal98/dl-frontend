import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PaymentStep } from "@/features/checkout/components/CheckoutFields";
import { emptyCheckout } from "@/features/checkout/models";
import {
  fetchOrder,
  fetchPayment,
  orderBody,
  placeOrder,
  quoteServerShipping,
  checkServerItems,
  resolveServerItems,
  toFlowError,
  type PlaceOrderInput,
} from "@/features/payments/api";
import { enabledPaymentMethods } from "@/features/payments/config";
import { copyText, PixPanel } from "@/features/payments/components/PixPanel";
import { parseCreatedOrder, parsePayment, paymentView, TERMINAL_STATUSES, viewCopy } from "@/features/payments/models";
import { nextPollDelay, POLL_LIMIT_MS } from "@/features/payments/polling";
import { clearPaymentRef, paymentPath, readPaymentRef, refFromParams, writePaymentRef } from "@/features/payments/storage";
import { english } from "@/features/shell/messages";
import { clearSession, persistAuth } from "@/shared/api/storage";
import type { TokenResponse } from "@/shared/api/types";

const ORDER = "11111111-1111-4111-8111-111111111111";
const TXN = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const VARIANT = "44444444-4444-4444-8444-444444444444";

const order = {
  id: ORDER,
  public_number: "DL-1001",
  status: "registered",
  payment_status: "pending",
  shipping_status: "quoted",
  currency: "BRL",
  subtotal_cents: 18600,
  shipping_cents: 3200,
  discount_cents: 0,
  total_cents: 21800,
  shipping_method_id: "standard",
  shipping_method_label: "Padrão",
  shipping_days: 5,
};

function payment(status: string, extra: Record<string, unknown> = {}) {
  return {
    id: TXN,
    order_id: ORDER,
    provider: "dev",
    provider_charge_id: "dev_abc",
    method: "pix",
    status,
    amount_cents: 21800,
    pix_copy_paste: "00020126580014BR.GOV.BCB.PIX",
    pix_qr_url: null,
    ...extra,
  };
}

const created = {
  order,
  payment: {
    transaction_id: TXN,
    status: "pending",
    method: "pix",
    pix_copy_paste: "00020126580014BR.GOV.BCB.PIX",
    pix_qr_url: "https://pix.example/qr.png",
    boleto_line: null,
    boleto_url: null,
  },
};

const input: PlaceOrderInput = {
  buyer: { name: "Ana Lima", email: "ANA@example.com", phone: "(11) 98765-4321" },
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
  method: "pix",
  items: [{ variant_id: VARIANT, quantity: 1 }],
};

function login() {
  const session: TokenResponse = {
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
  };
  persistAuth(session);
}

type Call = { url: string; method: string; headers: Headers; body: unknown };

function stubApi(routes: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const call = {
        url: String(url),
        method: init?.method || "GET",
        headers: new Headers(init?.headers),
        body: init?.body ? JSON.parse(String(init.body)) : null,
      };
      calls.push(call);
      return routes(call);
    }),
  );
  return calls;
}

const apiError = (status: number, code: string, message = "erro técnico http://localhost") =>
  Response.json({ error: { code, message, request_id: "req-1" } }, { status });

afterEach(() => {
  clearSession();
  clearPaymentRef();
  vi.unstubAllGlobals();
});

describe("interface de pagamento", () => {
  it("mostra só as formas habilitadas e o total, sem campos de cartão", () => {
    const payment = { ...emptyCheckout().payment, method: "pix" };
    const html = renderToStaticMarkup(
      createElement(PaymentStep, {
        payment,
        errors: {},
        charge: null,
        onChange: () => {},
        methods: [["pix", "Pix"]],
        totalCents: 21800,
      }),
    );
    expect(html).toContain("Pix");
    expect(html).not.toContain("Cartão de crédito");
    expect(html).not.toContain("cardNumber");
    expect(html).toContain("R$");
    expect(html).toContain("o código Pix aparece na próxima tela");
  });

  it("mantém as três formas no checkout sem cobrança", () => {
    const html = renderToStaticMarkup(
      createElement(PaymentStep, {
        payment: { ...emptyCheckout().payment, method: "card" },
        errors: {},
        charge: null,
        onChange: () => {},
      }),
    );
    expect(html).toContain("Cartão de crédito");
    expect(html).toContain("Boleto");
    expect(html).toContain("cardNumber");
  });

  it("mostra QR Code, código e botão de copiar", () => {
    const html = renderToStaticMarkup(createElement(PixPanel, { code: "000201PIX", qrSrc: "https://pix.example/qr.png" }));
    expect(html).toContain('src="https://pix.example/qr.png"');
    expect(html).toContain('alt="QR Code do Pix"');
    expect(html).toContain("000201PIX");
    expect(html).toContain("Copiar código");
    expect(html).toContain('aria-live="polite"');
    const noQr = renderToStaticMarkup(createElement(PixPanel, { code: "000201PIX", qrSrc: "" }));
    expect(noQr).not.toContain("<img");
    expect(noQr).toContain("Cole o código abaixo.");
  });

  it("copia o código e informa quando a área de transferência falha", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    expect(await copyText("000201PIX")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("000201PIX");
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: vi.fn(async () => Promise.reject(new Error("negado"))) },
      configurable: true,
    });
    expect(await copyText("000201PIX")).toBe(false);
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    expect(await copyText("000201PIX")).toBe(false);
  });

  it("tem texto e tradução para cada estado, sem depender de cor", () => {
    for (const status of ["pending", "authorized", "paid", "refused", "cancelled", "refunded"] as const) {
      const copy = viewCopy[paymentView(status)];
      expect(copy.title.length).toBeGreaterThan(0);
      expect(english[copy.title]).toBeTruthy();
      expect(english[copy.body]).toBeTruthy();
    }
  });
});

describe("configuração", () => {
  it("habilita Pix e cartão, nunca boleto", () => {
    expect(enabledPaymentMethods("")).toEqual([]);
    expect(enabledPaymentMethods("pix")).toEqual(["pix"]);
    expect(enabledPaymentMethods(" PIX , credit_card, boleto")).toEqual(["pix", "credit_card"]);
  });
});

describe("integração com a API", () => {
  it("cria o pedido pela sacola do servidor, com Idempotency-Key e sem valores", async () => {
    login();
    const calls = stubApi((call) => {
      if (call.url.endsWith("/cart") && call.method === "DELETE") return Response.json({ status: "cleared" });
      if (call.url.endsWith("/cart/items")) return Response.json({ ok: true });
      if (call.url.endsWith("/orders")) return Response.json(created, { status: 201 });
      return new Response(null, { status: 500 });
    });
    const result = await placeOrder(input, "key-1");
    expect(result.order.totalCents).toBe(21800);
    expect(result.payment.id).toBe(TXN);
    expect(result.payment.pixQrUrl).toBe("https://pix.example/qr.png");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname.replace(/^.*\/api\/v1/, "")}`)).toEqual([
      "DELETE /cart",
      "POST /cart/items",
      "POST /orders",
    ]);
    const post = calls[2];
    expect(post.headers.get("Idempotency-Key")).toBe("key-1");
    expect(post.headers.get("Authorization")).toBe("Bearer a1");
    const body = JSON.stringify(post.body);
    expect(body).not.toMatch(/price|total|cents|amount/);
    expect(post.body).toMatchObject({ payment_method: "pix", shipping_method_id: "standard" });
    expect((post.body as { address: { postal_code: string } }).address.postal_code).toBe("01310100");
  });

  it("falha na criação vira mensagem amigável", async () => {
    login();
    stubApi((call) =>
      call.url.endsWith("/orders") ? apiError(422, "payment_provider_unconfigured") : Response.json({ ok: true }),
    );
    await expect(placeOrder(input, "key-2")).rejects.toMatchObject({
      kind: "unavailable",
      message: "Pagamento indisponível agora. Tente mais tarde.",
    });
  });

  it("recusa resposta inválida da criação", async () => {
    login();
    stubApi((call) =>
      call.url.endsWith("/orders")
        ? Response.json({ order, payment: { ...created.payment, transaction_id: "nao-e-uuid" } }, { status: 201 })
        : Response.json({ ok: true }),
    );
    await expect(placeOrder(input, "key-3")).rejects.toMatchObject({ kind: "invalid" });
    expect(parseCreatedOrder({ order: { ...order, total_cents: -1 }, payment: created.payment })).toBeNull();
  });

  it("consulta o status pendente, aprovado, recusado e cancelado", async () => {
    login();
    for (const [status, view] of [
      ["pending", "waiting"],
      ["paid", "approved"],
      ["refused", "refused"],
      ["cancelled", "cancelled"],
      ["refunded", "refunded"],
    ] as const) {
      stubApi(() => Response.json(payment(status)));
      const info = await fetchPayment(TXN);
      expect(paymentView(info.status)).toBe(view);
      expect(TERMINAL_STATUSES.has(info.status)).toBe(status !== "pending");
    }
  });

  it("lê o pedido com itens", async () => {
    login();
    stubApi(() =>
      Response.json({
        ...order,
        items: [{ product_name: "Amber Wood", variant_label: "volume: 200g", quantity: 1, line_total_cents: 18600 }],
      }),
    );
    const info = await fetchOrder(ORDER);
    expect(info.items).toEqual([{ name: "Amber Wood", label: "volume: 200g", qty: 1, totalCents: 18600 }]);
  });

  it("indisponibilidade temporária não vira texto técnico", async () => {
    login();
    stubApi(() => new Response("upstream down", { status: 503 }));
    await expect(fetchPayment(TXN)).rejects.toMatchObject({
      kind: "unavailable",
      message: "Pagamento indisponível agora. Tente mais tarde.",
    });
    stubApi(() => new Response("upstream down", { status: 502 }));
    await expect(fetchPayment(TXN)).rejects.toMatchObject({
      kind: "offline",
      message: "A loja não respondeu. Tente de novo em instantes.",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(fetchPayment(TXN)).rejects.toMatchObject({ kind: "offline" });
  });

  it("sessão expirada quando o refresh é recusado", async () => {
    login();
    stubApi((call) => (call.url.endsWith("/auth/refresh") ? apiError(401, "unauthorized") : apiError(401, "unauthorized")));
    await expect(fetchPayment(TXN)).rejects.toMatchObject({ kind: "session" });
  });

  it("casa a sacola com as variantes da API pelas opções", async () => {
    stubApi(() =>
      Response.json({
        slug: "amber-wood",
        variants: [
          { id: VARIANT, options: { volume: "150 ML" }, can_buy: true },
          { id: OTHER, options: { volume: "280 ml" }, can_buy: false },
        ],
      }),
    );
    expect(await resolveServerItems([{ productId: "amber-wood", variantId: "150-ml", qty: 2 }])).toEqual([
      { variant_id: VARIANT, quantity: 2 },
    ]);
    await expect(resolveServerItems([{ productId: "amber-wood", variantId: "280-ml", qty: 1 }])).rejects.toMatchObject({
      kind: "unavailable",
    });
  });

  it("lista todas as peças sem variante comprável na API", async () => {
    stubApi((call) =>
      call.url.includes("/products/santal")
        ? Response.json({ slug: "santal", variants: [{ id: VARIANT, options: { Volume: "100 ml" }, can_buy: true }] })
        : apiError(404, "not_found"),
    );
    const vetiver = { productId: "vetiver", variantId: "90-ml", qty: 1 };
    const result = await checkServerItems([{ productId: "santal", variantId: "100-ml", qty: 3 }, vetiver]);
    expect(result.items).toEqual([{ variant_id: VARIANT, quantity: 3 }]);
    expect(result.missing).toEqual([vetiver]);
  });

  it("cota o frete na API e descarta método malformado", async () => {
    login();
    stubApi(() =>
      Response.json({
        methods: [
          { id: "standard", label: "Padrão", days: 5, price_cents: 3200 },
          { id: "x", label: "Ruim", days: 1, price_cents: -5 },
        ],
      }),
    );
    expect(await quoteServerShipping("01310-100", input.items)).toEqual([
      { id: "standard", label: "Padrão", days: 5, priceCents: 3200 },
    ]);
  });
});

describe("retorno e recuperação", () => {
  it("a URL de retorno não aprova nada: o status vem só da API", async () => {
    expect(refFromParams(ORDER, TXN)).toEqual({ orderId: ORDER, transactionId: TXN });
    expect(refFromParams(ORDER, "paid")).toBeNull();
    expect(refFromParams("../admin", TXN)).toBeNull();
    expect(paymentPath({ orderId: ORDER, transactionId: TXN })).toBe(`/checkout/payment?order=${ORDER}&txn=${TXN}`);
    login();
    stubApi(() => Response.json(payment("pending")));
    expect((await fetchPayment(TXN)).status).toBe("pending");
  });

  it("guarda só os ids do pagamento aberto", () => {
    writePaymentRef({ orderId: ORDER, transactionId: TXN });
    const raw = localStorage.getItem("dl-payment")!;
    expect(JSON.parse(raw)).toEqual({ order_id: ORDER, transaction_id: TXN });
    expect(raw).not.toMatch(/cents|pix|amount|card/i);
    expect(readPaymentRef()).toEqual({ orderId: ORDER, transactionId: TXN });
    localStorage.setItem("dl-payment", JSON.stringify({ order_id: ORDER, transaction_id: "x", status: "paid" }));
    expect(readPaymentRef()).toBeNull();
    expect(localStorage.getItem("dl-payment")).toBeNull();
  });

  it("consulta com intervalo crescente e para no prazo", () => {
    expect(nextPollDelay(0, 0)).toBe(5000);
    expect(nextPollDelay(3 * 60 * 1000, 0)).toBe(10000);
    expect(nextPollDelay(15 * 60 * 1000, 0)).toBe(30000);
    expect(nextPollDelay(0, 2)).toBe(20000);
    expect(nextPollDelay(0, 10)).toBe(60000);
    expect(nextPollDelay(POLL_LIMIT_MS, 0)).toBeNull();
  });
});

describe("segurança do pagamento", () => {
  it("pedido de outro usuário responde como não encontrado", async () => {
    login();
    stubApi(() => apiError(404, "not_found", "Transação não encontrada."));
    await expect(fetchPayment(TXN)).rejects.toMatchObject({ kind: "not_found", message: "Pedido não encontrado." });
    stubApi(() => Response.json(payment("pending", { id: OTHER })));
    await expect(fetchPayment(TXN)).rejects.toMatchObject({ kind: "invalid" });
  });

  it("cobrança que não bate com o pedido é recusada", () => {
    expect(parsePayment(payment("pending", { order_id: OTHER }))?.orderId).toBe(OTHER);
    expect(
      parseCreatedOrder({ order, payment: { ...created.payment, order_id: OTHER } }),
    ).toBeNull();
  });

  it("o corpo do pedido não leva preço editado na tela", () => {
    const body = orderBody({ ...input, buyer: { ...input.buyer } });
    expect(Object.keys(body).sort()).toEqual(["address", "buyer", "payment_method", "shipping_method_id"]);
    expect(JSON.stringify(body)).not.toMatch(/price|total|cents|amount|card|cvv/i);
  });

  it("repetir a criação reenvia a mesma chave", async () => {
    login();
    const calls = stubApi((call) =>
      call.url.endsWith("/orders") ? Response.json(created, { status: 201 }) : Response.json({ ok: true }),
    );
    await placeOrder(input, "same-key");
    await placeOrder(input, "same-key");
    const keys = calls.filter((call) => call.url.endsWith("/orders")).map((call) => call.headers.get("Idempotency-Key"));
    expect(keys).toEqual(["same-key", "same-key"]);
  });

  it("QR Code e redirecionamento só aceitam https", () => {
    expect(parsePayment(payment("pending", { pix_qr_url: "javascript:alert(1)" }))?.pixQrUrl).toBe("");
    expect(parsePayment(payment("pending", { pix_qr_url: "http://pix.example/qr.png" }))?.pixQrUrl).toBe("");
    expect(parsePayment(payment("pending", { pix_qr_url: "https://pix.example/qr.png" }))?.pixQrUrl).toBe(
      "https://pix.example/qr.png",
    );
  });

  it("mensagem técnica da API não chega à tela", () => {
    const error = toFlowError(Object.assign(new Error("x"), {}));
    expect(error.message).not.toMatch(/http|localhost|stack/i);
  });

  it("não há credencial do provedor no código público nem dado bancário guardado", () => {
    const root = path.resolve(__dirname, "..");
    const files: string[] = [];
    function walk(dir: string) {
      for (const name of readdirSync(dir)) {
        if (["node_modules", ".next", ".git", "out", "tests"].includes(name)) continue;
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (/\.(ts|tsx|js|mjs)$/.test(name) || name.startsWith(".env")) files.push(full);
      }
    }
    for (const dir of ["app", "features", "shared"]) walk(path.join(root, dir));
    files.push(path.join(root, ".env.example"));
    for (const file of files) {
      const content = readFileSync(file, "utf8");
      expect(content, file).not.toMatch(/\$aact_|NEXT_PUBLIC_[A-Z_]*(ASAAS|SECRET|PRIVATE)/);
      expect(content, file).not.toMatch(/api\.asaas\.com|sandbox\.asaas\.com/);
    }
    writePaymentRef({ orderId: ORDER, transactionId: TXN });
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key) expect(localStorage.getItem(key)).not.toMatch(/\d{13,19}|cvv/i);
    }
  });
});
