import { afterEach, describe, expect, it, vi } from "vitest";
import { productPayload, syncCatalog, syncSummary, variantPayload } from "@/features/admin/catalogSync";
import { categories, products } from "@/features/catalog/data";
import { normalizeOptions } from "@/features/payments/api";
import { clearSession, persistAuth } from "@/shared/api/storage";

const UUID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function login() {
  persistAuth({
    access_token: "a1",
    refresh_token: "r1",
    token_type: "bearer",
    expires_in: 3600,
    user: {
      id: "u1",
      email: "admin@example.com",
      full_name: "Admin",
      phone: null,
      locale: "pt-BR",
      role: "admin",
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  });
}

type Call = { method: string; path: string; body: Record<string, unknown> | null };

function stub(route: (call: Call) => Response) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const call = {
        method: init?.method || "GET",
        path: String(url).replace(/^.*\/api\/v1/, ""),
        body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
      };
      calls.push(call);
      return route(call);
    }),
  );
  return calls;
}

afterEach(() => {
  clearSession();
  vi.unstubAllGlobals();
});

describe("envio do catálogo do site para a API", () => {
  it("monta a variante com as mesmas opções, preço e estoque da peça local", () => {
    const amber = products.find((item) => item.slug === "amber-wood")!;
    const body = variantPayload(amber, amber.variants[0]);
    expect(body).toMatchObject({
      options: { Volume: "150 ml" },
      price_cents: 18600,
      stock_mode: "tracked",
      initial_qty: 6,
      status: "active",
    });
    expect(normalizeOptions(body.options)).toBe(normalizeOptions({ volume: "150ml" }));
    expect(productPayload(amber, UUID(1))).toMatchObject({
      slug: "amber-wood",
      category_id: UUID(1),
      line: "casa",
      status: "published",
      name_i18n: { pt: "Amber Wood", en: "Amber Wood" },
    });
  });

  it("cria categorias e peças que faltam, publica rascunho e acrescenta só a variante ausente", async () => {
    login();
    const amber = products.find((item) => item.slug === "amber-wood")!;
    let next = 100;
    const calls = stub(({ method, path }) => {
      if (method === "GET" && path === "/admin/categories") {
        return Response.json({ items: [{ id: UUID(1), slug: "casa-velas", status: "published" }] });
      }
      if (method === "POST" && path === "/admin/categories") return Response.json({ id: UUID(next++) }, { status: 201 });
      if (method === "GET" && path.startsWith("/admin/products?q=amber-wood")) {
        return Response.json({ items: [{ id: UUID(50), slug: "amber-wood", status: "draft" }], total: 1 });
      }
      if (method === "GET" && path.startsWith("/admin/products?q=")) return Response.json({ items: [], total: 0 });
      if (method === "GET" && path === `/admin/products/${UUID(50)}`) {
        return Response.json({ id: UUID(50), variants: [{ id: UUID(51), options: { volume: "150 ML" } }] });
      }
      return Response.json({ id: UUID(next++) }, { status: method === "POST" ? 201 : 200 });
    });

    const report = await syncCatalog();

    expect(report.categories).toBe(categories.length - 1);
    expect(report.products).toBe(products.length - 1);
    expect(report.variants).toBe(amber.variants.length - 1);
    expect(report.failed).toEqual([]);
    expect(calls.filter((c) => c.method === "POST" && c.path === "/admin/products")).toHaveLength(products.length - 1);
    expect(calls).toContainEqual({ method: "PATCH", path: `/admin/products/${UUID(50)}`, body: { status: "published" } });
    const variantPosts = calls.filter((c) => c.method === "POST" && c.path === `/admin/products/${UUID(50)}/variants`);
    expect(variantPosts.map((c) => c.body?.options)).toEqual([{ Volume: "280 ml" }]);
  });

  it("interrompe sem permissão de admin", async () => {
    login();
    stub(({ path }) =>
      path === "/admin/categories"
        ? Response.json({ items: categories.map((c, i) => ({ id: UUID(i + 1), slug: c.slug })) })
        : Response.json({ error: { code: "forbidden", message: "x" } }, { status: 403 }),
    );
    await expect(syncCatalog()).rejects.toMatchObject({ status: 403 });
  });

  it("resume o resultado em uma frase", () => {
    expect(syncSummary({ categories: 0, products: 2, variants: 0, kept: 1, failed: ["Santal"] })).toBe(
      "2 peças criadas, 1 já existia. Sem envio: Santal.",
    );
  });
});
