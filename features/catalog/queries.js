/**
 * Acesso ao catálogo local.
 * As páginas usam só estas funções. Numa integração futura, o corpo
 * de cada uma passa a chamar a API — a assinatura permanece.
 */
import { categories, products } from "@/features/catalog/data";

export function isOnDemand(variant) {
  return variant?.stockMode === "sob_demanda";
}

export function canBuy(variant) {
  if (!variant) return false;
  if (isOnDemand(variant)) return true;
  return variant.stock > 0;
}

export function getCategories() {
  return categories;
}

export function getCategory(slug) {
  return categories.find((category) => category.slug === slug) || null;
}

export function getProducts() {
  return products;
}

export function getProduct(slug) {
  return products.find((product) => product.slug === slug) || null;
}

export function getProductById(id) {
  return products.find((product) => product.id === id) || null;
}

export function getProductsByCategory(slug) {
  return products.filter((product) => product.category === slug);
}

export function getFeatured() {
  return products
    .filter((product) => product.featuredRank > 0)
    .sort((a, b) => b.featuredRank - a.featuredRank);
}

export function getRelated(product) {
  if (!product) return [];
  return product.related.map((id) => products.find((item) => item.id === id)).filter(Boolean);
}

export function priceOf(product) {
  return Math.min(...product.variants.map((variant) => variant.price));
}

export function entryVariant(product) {
  return product.variants.find((variant) => canBuy(variant)) || product.variants[0];
}

export function facetOptions(list, key) {
  const values = new Set();
  list.forEach((product) => {
    const facet = product.facets[key];
    if (Array.isArray(facet)) facet.forEach((value) => values.add(value));
    else if (facet) values.add(facet);
  });
  return [...values];
}

export function filterProducts(list, { min, max, attrs }) {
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

export function sortProducts(list, sort) {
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

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export function searchProducts(query) {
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
