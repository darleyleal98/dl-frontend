import { categories as brandCategories, products as brandProducts } from "@/features/catalog/data";
import type { Category, Product, Variant } from "@/features/catalog/types";
import { normalizeOptions } from "@/features/payments/api";
import { ApiError, apiFetch } from "@/shared/api/client";

const MAX_STOCK = 1_000_000;

export type SyncReport = {
  categories: number;
  products: number;
  variants: number;
  kept: number;
  failed: string[];
};

export type SyncProgress = { done: number; total: number };

type Remote = { id: string; slug: string; status?: string };

function i18n(value: string): Record<string, string> {
  return { pt: value, en: value };
}

function list(value: unknown): Remote[] {
  const items = (value as { items?: unknown })?.items;
  if (!Array.isArray(items)) return [];
  return items.flatMap((item) => {
    const row = item as { id?: unknown; slug?: unknown; status?: unknown };
    if (typeof row.id !== "string" || typeof row.slug !== "string") return [];
    return [{ id: row.id, slug: row.slug, status: typeof row.status === "string" ? row.status : undefined }];
  });
}

export function categoryPayload(category: Category, order: number) {
  return {
    slug: category.slug,
    line: category.line,
    name_i18n: i18n(category.name),
    nav_i18n: i18n(category.nav),
    description_i18n: i18n(category.description),
    eyebrow_i18n: i18n(category.eyebrow),
    sort_order: order,
    status: "published",
  };
}

/** Mesmas opções, preço e estoque da peça local: o checkout casa a sacola por elas. */
export function variantPayload(product: Product, variant: Variant) {
  const onDemand = variant.stockMode === "sob_demanda" || variant.stock === null;
  return {
    sku: `${product.slug}-${variant.id}`.slice(0, 64),
    options: variant.options,
    price_cents: variant.price,
    compare_at_cents: variant.compareAt,
    stock_mode: onDemand ? "on_demand" : "tracked",
    lead_days: variant.leadDays ?? null,
    status: "active",
    initial_qty: onDemand ? 0 : Math.min(MAX_STOCK, Math.max(0, Math.trunc(variant.stock ?? 0))),
  };
}

export function productPayload(product: Product, categoryId: string) {
  return {
    slug: product.slug,
    category_id: categoryId,
    line: product.line,
    name_i18n: i18n(product.name),
    descriptor_i18n: i18n(product.descriptor),
    description_i18n: i18n(product.description),
    short_i18n: i18n(product.short),
    badge_i18n: product.badge ? i18n(product.badge) : null,
    featured_rank: product.featuredRank,
    facets: product.facets,
    specs: product.specs,
    status: "published",
    variants: product.variants.map((variant) => variantPayload(product, variant)),
  };
}

async function remoteCategories(): Promise<Map<string, string>> {
  const found = list(await apiFetch<unknown>("/admin/categories"));
  return new Map(found.map((item) => [item.slug, item.id]));
}

async function remoteProduct(slug: string): Promise<Remote | undefined> {
  const data = await apiFetch<unknown>(`/admin/products?q=${encodeURIComponent(slug)}&page_size=100`);
  return list(data).find((item) => item.slug === slug);
}

async function remoteVariantKeys(productId: string): Promise<Set<string>> {
  const data = await apiFetch<{ variants?: unknown }>(`/admin/products/${encodeURIComponent(productId)}`);
  const variants = Array.isArray(data?.variants) ? data.variants : [];
  return new Set(
    variants.flatMap((item) => {
      const options = (item as { options?: unknown }).options;
      return options && typeof options === "object" ? [normalizeOptions(options as Record<string, unknown>)] : [];
    }),
  );
}

/**
 * Cria na API as categorias, peças e variantes do catálogo do site que ainda não existem.
 * O que já existe fica como está, salvo peça em rascunho, que é publicada.
 */
export async function syncCatalog(onProgress?: (progress: SyncProgress) => void): Promise<SyncReport> {
  const report: SyncReport = { categories: 0, products: 0, variants: 0, kept: 0, failed: [] };
  const siteCategories = brandCategories;
  const siteProducts = brandProducts;
  const categoryIds = await remoteCategories();

  for (const [index, category] of siteCategories.entries()) {
    if (categoryIds.has(category.slug)) continue;
    try {
      const created = await apiFetch<{ id?: unknown }>("/admin/categories", {
        method: "POST",
        body: categoryPayload(category, index + 1),
      });
      if (typeof created?.id === "string") {
        categoryIds.set(category.slug, created.id);
        report.categories += 1;
      }
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 409)) throw error;
    }
  }
  if (siteCategories.some((category) => !categoryIds.has(category.slug))) {
    for (const [slug, id] of await remoteCategories()) categoryIds.set(slug, id);
  }

  const total = siteProducts.length;
  for (const [index, product] of siteProducts.entries()) {
    onProgress?.({ done: index, total });
    const categoryId = categoryIds.get(product.category);
    if (!categoryId) {
      report.failed.push(product.name);
      continue;
    }
    try {
      const existing = await remoteProduct(product.slug);
      if (!existing) {
        await apiFetch("/admin/products", { method: "POST", body: productPayload(product, categoryId) });
        report.products += 1;
        continue;
      }
      if (existing.status !== "published") {
        await apiFetch(`/admin/products/${encodeURIComponent(existing.id)}`, {
          method: "PATCH",
          body: { status: "published" },
        });
      }
      const keys = await remoteVariantKeys(existing.id);
      let added = 0;
      for (const variant of product.variants) {
        if (keys.has(normalizeOptions(variant.options))) continue;
        await apiFetch(`/admin/products/${encodeURIComponent(existing.id)}/variants`, {
          method: "POST",
          body: variantPayload(product, variant),
        });
        added += 1;
      }
      report.variants += added;
      if (!added) report.kept += 1;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) throw error;
      report.failed.push(product.name);
    }
  }
  onProgress?.({ done: total, total });
  return report;
}

export function syncSummary(report: SyncReport): string {
  const parts = [
    `${report.products} ${report.products === 1 ? "peça criada" : "peças criadas"}`,
    `${report.kept} ${report.kept === 1 ? "já existia" : "já existiam"}`,
  ];
  if (report.variants) parts.push(`${report.variants} ${report.variants === 1 ? "variante nova" : "variantes novas"}`);
  if (report.categories) parts.push(`${report.categories} ${report.categories === 1 ? "categoria nova" : "categorias novas"}`);
  const text = `${parts.join(", ")}.`;
  return report.failed.length ? `${text} Sem envio: ${report.failed.join(", ")}.` : text;
}
