/**
 * Acesso ao catálogo.
 * As peças e as categorias delas vêm da API, carregadas depois do login por `features/catalog/remote.ts`.
 * As categorias da marca, em `data.ts`, seguem no menu, no rodapé e nas linhas da home.
 */
import { categories as brandCategories, products as brandProducts } from "@/features/catalog/data";
import type { Category, Product, Variant } from "@/features/catalog/types";

export type CatalogStatus = "idle" | "guest" | "loading" | "ready" | "error";

export type CatalogState = {
  status: CatalogStatus;
  owner: string;
  categories: Category[];
  products: Product[];
};

const initialState: CatalogState = { status: "idle", owner: "", categories: [], products: [] };
let state: CatalogState = initialState;
const listeners = new Set<() => void>();

export function getCatalogState(): CatalogState {
  return state;
}

/** Estado do HTML do servidor. A hidratação parte dele mesmo com o catálogo já carregado na aba. */
export function getInitialCatalogState(): CatalogState {
  return initialState;
}

export function setCatalogState(next: Partial<CatalogState>): void {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export function subscribeCatalog(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Catálogo parado: sem carga em andamento e sem retentativa pendente. */
export function catalogSettled(status: CatalogStatus): boolean {
  return status === "guest" || status === "ready" || status === "error";
}

/** Slugs da marca, para a exportação estática gerar as rotas dinâmicas. */
export function brandCategorySlugs(): string[] {
  return brandCategories.map((category) => category.slug);
}

export function brandProductSlugs(): string[] {
  return brandProducts.map((product) => product.slug);
}

export function isOnDemand(variant: Variant | null | undefined) {
  return variant?.stockMode === "sob_demanda";
}

export function canBuy(variant: Variant | null | undefined) {
  if (!variant) return false;
  if (isOnDemand(variant)) return true;
  return (variant.stock ?? 0) > 0;
}

/** Categorias da marca: menu, rodapé e linhas da home. */
export function getCategories() {
  return brandCategories;
}

/** Categorias do catálogo da API. */
export function getCatalogCategories() {
  return state.categories;
}

export function getCategory(slug: string): Category | null {
  return (
    state.categories.find((category) => category.slug === slug) ||
    brandCategories.find((category) => category.slug === slug) ||
    null
  );
}

export function getProducts() {
  return state.products;
}

export function getProduct(slug: string): Product | null {
  return state.products.find((product) => product.slug === slug) || null;
}

export function getProductById(id: string): Product | null {
  return state.products.find((product) => product.id === id) || null;
}

/**
 * Peças da categoria. Um slug da marca sem categoria igual na API mostra as peças da linha,
 * para o menu continuar levando a algum lugar.
 */
export function getProductsByCategory(slug: string) {
  const own = state.products.filter((product) => product.category === slug);
  if (own.length || state.categories.some((category) => category.slug === slug)) return own;
  const brand = brandCategories.find((category) => category.slug === slug);
  return brand ? state.products.filter((product) => product.line === brand.line) : [];
}

/** Peças em destaque. Sem destaque marcado, as primeiras do catálogo. */
export function getFeatured() {
  const featured = state.products
    .filter((product) => product.featuredRank > 0)
    .sort((a, b) => b.featuredRank - a.featuredRank);
  return featured.length ? featured : state.products.slice(0, 8);
}

export function getRelated(product: Product | null | undefined): Product[] {
  if (!product) return [];
  return product.related
    .map((id) => state.products.find((item) => item.id === id))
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
  return state.products.filter((product) => {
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
