/**
 * Acesso ao catálogo local.
 * As páginas usam só estas funções. Numa integração futura, o corpo
 * de cada uma passa a chamar a API — a assinatura permanece.
 */
import { categories, products } from "@/features/catalog/data";
import type { Category, Product, Variant } from "@/features/catalog/types";

export function isOnDemand(variant: Variant | null | undefined) {
  return variant?.stockMode === "sob_demanda";
}

export function canBuy(variant: Variant | null | undefined) {
  if (!variant) return false;
  if (isOnDemand(variant)) return true;
  return (variant.stock ?? 0) > 0;
}

export function getCategories() {
  return categories;
}

export function getCategory(slug: string): Category | null {
  return categories.find((category) => category.slug === slug) || null;
}

export function getProducts() {
  return products;
}

export function getProduct(slug: string): Product | null {
  return products.find((product) => product.slug === slug) || null;
}

export function getProductById(id: string): Product | null {
  return products.find((product) => product.id === id) || null;
}

export function getProductsByCategory(slug: string) {
  return products.filter((product) => product.category === slug);
}

export function getFeatured() {
  return products
    .filter((product) => product.featuredRank > 0)
    .sort((a, b) => b.featuredRank - a.featuredRank);
}

export function getRelated(product: Product | null | undefined): Product[] {
  if (!product) return [];
  return product.related
    .map((id) => products.find((item) => item.id === id))
    .filter((item): item is Product => Boolean(item));
}

export function priceOf(product: Product) {
  return Math.min(...product.variants.map((variant) => variant.price));
}

export function entryVariant(product: Product) {
  return product.variants.find((variant) => canBuy(variant)) || product.variants[0];
}

export function facetOptions(list: Product[], key: string) {
  const values = new Set<string>();
  list.forEach((product) => {
    const facet = product.facets[key];
    if (Array.isArray(facet)) facet.forEach((value) => values.add(value));
    else if (facet) values.add(facet);
  });
  return [...values];
}

export function filterProducts(
  list: Product[],
  {
    min,
    max,
    attrs,
  }: { min?: string | number | null; max?: string | number | null; attrs?: Record<string, string[] | undefined> }
) {
  return list.filter((product) => {
    const price = priceOf(product) / 100;
    if (min !== "" && min != null && price < Number(min)) return false;
    if (max !== "" && max != null && price > Number(max)) return false;
    for (const [key, values] of Object.entries(attrs || {})) {
      if (!values?.length) continue;
      const facet = product.facets[key];
      const matches = Array.isArray(facet)
        ? values.some((value) => facet.includes(value))
        : values.includes(facet);
      if (!matches) return false;
    }
    return true;
  });
}

export function sortProducts(list: Product[], sort: string) {
  const copy = [...list];
  if (sort === "menor-preco") copy.sort((a, b) => priceOf(a) - priceOf(b));
  else if (sort === "maior-preco") copy.sort((a, b) => priceOf(b) - priceOf(a));
  else if (sort === "nome") copy.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  else if (sort === "mais-vendidos") {
    copy.sort(
      (a, b) =>
        (b.soldCount || 0) - (a.soldCount || 0) ||
        b.featuredRank - a.featuredRank ||
        a.name.localeCompare(b.name, "pt-BR")
    );
  } else {
    copy.sort(
      (a, b) => b.featuredRank - a.featuredRank || a.name.localeCompare(b.name, "pt-BR")
    );
  }
  return copy;
}

function normalize(value: string) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export function searchProducts(query: string) {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  return products.filter((product) => {
    const category = getCategory(product.category);
    const hay = normalize(
      [
        product.name,
        product.descriptor,
        product.short,
        product.description,
        product.line,
        category?.name,
        category?.nav,
        category?.lineLabel,
        ...product.specs.map((spec) => `${spec.label} ${spec.value}`),
        ...Object.values(product.facets).flatMap((value) => (Array.isArray(value) ? value : [value])),
      ].join(" ")
    );
    return tokens.every((token) => hay.includes(token));
  });
}
