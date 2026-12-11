import { afterEach, describe, expect, it, vi } from "vitest";
import { categories as brandCategories, products as brandProducts } from "@/features/catalog/data";
import { getCatalogState, getProductsByCategory, setCatalogState } from "@/features/catalog/queries";
import {
  CATALOG_CACHE_KEY,
  fetchRemoteCatalog,
  loadCatalog,
  resetCatalog,
  toCategory,
  toProduct,
} from "@/features/catalog/remote";
import { sessionStore } from "./setup";
import { checkServerItems } from "@/features/payments/api";
import { clearSession, persistAuth } from "@/shared/api/storage";
import type { TokenResponse } from "@/shared/api/types";

const SHIRT = "11111111-1111-4111-8111-111111111111";
const WHITE = "22222222-2222-4222-8222-222222222222";
const LAST = "33333333-3333-4333-8333-333333333333";

const shirt = {
  id: "p1",
  slug: "camisa",
  line: "vestuario",
  name: "Camisa",
  short: "Linho lavado.",
  badge: null,
  category_slug: "camisas",
  category_name: "Camisas",
  image_url: "https://placehold.co/600x800",
  image_alt: null,
  price_cents: 9000,
  compare_at_cents: null,
  can_buy: true,
  featured_rank: 0,
  descriptor: "Camisa de linho",
  description: "Corte reto.",
  facets: { cor: ["preto", 3] },
  specs: [{ label: "Tecido", value: "Linho" }, "solto"],
  images: [
    { id: "i2", url: "https://img.example/2.jpg", alt: "Costas", sort_order: 2 },
    { id: "i1", url: "https://img.example/1.jpg", alt: "Frente", sort_order: 1 },
    { id: "i3", url: "http://img.example/3.jpg", alt: "Inseguro", sort_order: 3 },
  ],
  variants: [
    {
      id: SHIRT,
      sku: "C-P",
      options: { cor: "preto", tamanho: "M" },
      price_cents: 9000,
      compare_at_cents: 12000,
      stock_mode: "tracked",
      lead_days: null,
      status: "active",
      can_buy: true,
      inventory: { qty_available: 5, qty_reserved: 2 },
    },
    {
      id: WHITE,
      sku: "C-B",
      options: { cor: "branco", tamanho: "M" },
      price_cents: 9000,
      compare_at_cents: null,
      stock_mode: "tracked",
      lead_days: null,
      status: "inactive",
      can_buy: false,
      inventory: null,
    },
    {
      id: LAST,
      sku: "C-E",
      options: { cor: "cru", tamanho: "G" },
      price_cents: 9500,
      compare_at_cents: null,
      stock_mode: "on_demand",
      lead_days: 10,
      status: "active",
      can_buy: true,
      inventory: null,
    },
  ],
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

function stubApi(routes: (url: string) => Response) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      calls.push(String(url));
      return routes(String(url));
    }),
  );
  return calls;
}

afterEach(() => {
  clearSession();
  sessionStore.clear();
  vi.unstubAllGlobals();
  setCatalogState({ status: "ready", owner: "test", categories: brandCategories, products: brandProducts });
});

describe("catálogo da API", () => {
  it("converte a peça com variantes, estoque, imagens seguras e especificações", () => {
    const product = toProduct(shirt)!;
    expect(product.id).toBe("camisa");
    expect(product.category).toBe("camisas");
    expect(product.images.map((image) => image.src)).toEqual(["https://img.example/1.jpg", "https://img.example/2.jpg"]);
    expect(product.specs).toEqual([{ label: "Tecido", value: "Linho" }]);
    expect(product.facets).toEqual({ cor: ["preto"] });
    expect(product.variants).toEqual([
      { id: SHIRT, options: { Cor: "Preto", Tamanho: "M" }, price: 9000, compareAt: 12000, stock: 3 },
      { id: LAST, options: { Cor: "Cru", Tamanho: "G" }, price: 9500, compareAt: null, stock: null, stockMode: "sob_demanda", leadDays: 10 },
    ]);
    expect(toProduct({ ...shirt, variants: [] })).toBeNull();
    expect(toProduct({ ...shirt, line: "outra" })).toBeNull();
  });

  it("converte a categoria com imagem da linha quando a API não manda imagem", () => {
    expect(
      toCategory({ id: "c1", slug: "camisas", line: "vestuario", name: "Camisas", nav_label: "Camisas", image_url: null, sort_order: 1 }),
    ).toMatchObject({ slug: "camisas", lineLabel: "Vestir", image: "/images/hero-vestuario.jpg", filters: [] });
    expect(toCategory({ slug: "x", line: "casa" })).toBeNull();
  });

  it("lê todas as páginas da lista e o detalhe de cada peça com o token", async () => {
    login();
    const calls = stubApi((url) => {
      if (url.endsWith("/categories")) return Response.json([{ slug: "camisas", line: "vestuario", name: "Camisas", nav_label: "Camisas" }]);
      if (url.includes("/products?page=1")) return Response.json({ items: Array.from({ length: 50 }, () => ({ slug: "camisa" })), total: 51, page: 1, page_size: 50 });
      if (url.includes("/products?page=2")) return Response.json({ items: [{ slug: "outra" }], total: 51, page: 2, page_size: 50 });
      if (url.endsWith("/products/outra")) return Response.json({ ...shirt, slug: "outra", name: "Outra" });
      return Response.json(shirt);
    });
    const catalog = await fetchRemoteCatalog();
    expect(calls.filter((url) => url.includes("/products?"))).toHaveLength(2);
    expect(catalog.categories.map((category) => category.slug)).toEqual(["camisas"]);
    expect(catalog.products.find((product) => product.slug === "outra")?.related).toContain("camisa");
  });

  it("fica vazio sem sessão e marca erro quando a API falha", async () => {
    await loadCatalog();
    expect(getCatalogState()).toMatchObject({ status: "guest", products: [] });
    login();
    stubApi(() => Response.json({ error: { code: "internal", message: "x" } }, { status: 500 }));
    await loadCatalog();
    expect(getCatalogState().status).toBe("error");
  });

  it("abre pela cópia da aba quando a API falha e limpa a cópia ao sair", async () => {
    login();
    stubApi((url) => {
      if (url.endsWith("/categories")) return Response.json([]);
      if (url.includes("/products?")) return Response.json({ items: [{ slug: "camisa" }], total: 1 });
      return Response.json(shirt);
    });
    await loadCatalog();
    expect(sessionStore.getItem(CATALOG_CACHE_KEY)).toContain("camisa");
    setCatalogState({ status: "idle", owner: "", categories: [], products: [] });
    stubApi(() => Response.json({ error: { code: "internal", message: "x" } }, { status: 500 }));
    await loadCatalog();
    expect(getCatalogState()).toMatchObject({ status: "ready", owner: "u1" });
    expect(getCatalogState().products.map((product) => product.slug)).toEqual(["camisa"]);
    resetCatalog();
    expect(sessionStore.getItem(CATALOG_CACHE_KEY)).toBeNull();
  });

  it("mostra as peças da linha numa categoria da marca que a API não tem", () => {
    const product = toProduct(shirt)!;
    setCatalogState({ status: "ready", categories: [], products: [product] });
    expect(getProductsByCategory("vestuario")).toEqual([product]);
    expect(getProductsByCategory("casa-velas")).toEqual([]);
  });

  it("casa a linha da sacola pelo UUID da variante", async () => {
    login();
    setCatalogState({ status: "ready", categories: [], products: [toProduct(shirt)!] });
    stubApi(() => Response.json(shirt));
    const result = await checkServerItems([{ productId: "camisa", variantId: SHIRT, qty: 2 }]);
    expect(result).toEqual({ items: [{ variant_id: SHIRT, quantity: 2 }], missing: [] });
  });
});
