import { afterEach, describe, expect, it, vi } from "vitest";
import { saveAccount } from "@/features/account/actions";
import { hasSession, loginPath, needsSession } from "@/features/account/session";
import { isAdminRole } from "@/features/admin/access";
import { isLive, parseSection } from "@/features/admin/home";
import { registerOrder } from "@/features/checkout/actions";
import { submitPayment } from "@/features/checkout/services";
import { canBuy, getProduct, searchProducts } from "@/features/catalog/queries";
import { searchPath } from "@/features/search/actions";
import { clearSession, readAccount } from "@/shared/api/storage";
import { paymentBody } from "@/shared/security";
import type { TokenResponse } from "@/shared/api/types";

afterEach(() => {
  clearSession();
  vi.unstubAllGlobals();
});

describe("fluxo da loja", () => {
  it("percorre busca, sessão, checkout e painel", async () => {
    const found = searchProducts("amber");
    expect(found.some((item) => item.slug === "amber-wood")).toBe(true);
    expect(searchPath("amber wood")).toBe("/search?q=amber%20wood");

    const product = getProduct("amber-wood");
    expect(product).not.toBeNull();
    const variant = product!.variants.find((item) => item.id === "150-ml")!;
    expect(canBuy(variant)).toBe(true);

    expect(needsSession("/cart")).toBe(false);
    expect(needsSession("/checkout")).toBe(true);
    expect(hasSession()).toBe(false);
    expect(loginPath("/checkout")).toBe("/account?next=%2Fcheckout");

    const session: TokenResponse = {
      access_token: "access-flow",
      refresh_token: "refresh-flow",
      token_type: "bearer",
      expires_in: 3600,
      user: {
        id: "user-flow",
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
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(session)));
    const form = new FormData();
    form.set("intent", "login");
    form.set("email", "ana@example.com");
    form.set("senha", "segredo1");
    const login = await saveAccount(null, form);
    expect(login.ok).toBe(true);
    expect(hasSession()).toBe(true);
    expect(isAdminRole(readAccount()?.role)).toBe(false);
    expect(needsSession("/admin")).toBe(true);

    const order = await registerOrder({
      buyer: { name: "Ana Lima", email: "ana@example.com", phone: "11987654321" },
      address: {
        postalCode: "01310100",
        street: "Rua Augusta",
        number: "10",
        complement: "",
        district: "Consolação",
        city: "São Paulo",
        state: "SP",
      },
      delivery: { methodId: "standard" },
      payment: { method: "pix", cardNumber: "4111111111111111", holder: "ANA", expiry: "08/28", code: "123" },
      lines: [{ productId: "amber-wood", variantId: "150-ml", qty: 1 }],
    });
    expect(order.ok).toBe(true);
    if (order.ok) {
      expect(order.record.total).toBe(18600 + 3200);
      expect(order.record).not.toHaveProperty("code");
    }
    expect(await submitPayment({ method: "card", cardNumber: "4111111111111111", code: "123" })).toBeNull();
    expect(paymentBody("card")).toEqual({ method: "card" });

    const section = parseSection({
      id: "home-1",
      component_type: "editorial_text",
      status: "published",
      title: "<script>alert(1)</script>Casa",
      payload: { body_i18n: { pt: "Texto", en: "" } },
    });
    expect(section?.title_i18n.pt).toBe("alert(1)Casa");
    expect(section?.title_i18n.pt.includes("<script>")).toBe(false);
    expect(section && isLive(section)).toBe(true);
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("superadmin")).toBe(true);
  });
});
