/**
 * Catálogo da API. Todas as rotas de catálogo exigem login.
 * Lê `GET /categories`, `GET /products` e o detalhe de cada peça, e converte para os tipos do site.
 */
import { getCatalogState, setCatalogState } from "@/features/catalog/queries";
import type { Category, Product, Spec, Variant } from "@/features/catalog/types";
import { hasSession } from "@/features/account/session";
import { apiFetch } from "@/shared/api/client";
import { readAccount } from "@/shared/api/storage";

const PAGE_SIZE = 50;
const MAX_PAGES = 20;
const DETAIL_CONCURRENCY = 4;
/** Teto de quantidade quando a API não informa o saldo. */
const UNTRACKED_LIMIT = 99;

const lineImage: Record<Product["line"], string> = {
  casa: "/images/hero-casa.jpg",
  vestuario: "/images/hero-vestuario.jpg",
};

const lineLabel: Record<Product["line"], string> = {
  casa: "Casa",
  vestuario: "Vestir",
};

type Raw = Record<string, unknown>;

function isRecord(value: unknown): value is Raw {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cents(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : null;
}

function line(value: unknown): Product["line"] | null {
  return value === "casa" || value === "vestuario" ? value : null;
}

/** Só aceita imagem por HTTPS ou caminho do próprio site. */
function imageUrl(value: unknown): string {
  const url = text(value);
  if (url.startsWith("https://")) return url;
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  return "";
}

function capitalize(value: string): string {
  return value ? value.charAt(0).toLocaleUpperCase("pt-BR") + value.slice(1) : value;
}

export function toCategory(raw: unknown): Category | null {
  if (!isRecord(raw)) return null;
  const slug = text(raw.slug);
  const kind = line(raw.line);
  const name = text(raw.name);
  if (!slug || !kind || !name) return null;
  return {
    slug,
    line: kind,
    lineLabel: lineLabel[kind],
    eyebrow: text(raw.eyebrow),
    name,
    nav: text(raw.nav_label) || name,
    description: text(raw.description),
    image: imageUrl(raw.image_url) || lineImage[kind],
    imageAlt: text(raw.image_alt) || name,
    filters: [],
  };
}

function toVariant(raw: unknown): Variant | null {
  if (!isRecord(raw)) return null;
  const id = text(raw.id);
  const price = cents(raw.price_cents);
  if (!id || price === null || raw.status === "inactive") return null;
  const options: Record<string, string> = {};
  if (isRecord(raw.options)) {
    for (const [key, value] of Object.entries(raw.options)) {
      if (typeof value === "string" || typeof value === "number") options[capitalize(key)] = capitalize(String(value));
    }
  }
  const variant: Variant = { id, options, price, compareAt: cents(raw.compare_at_cents), stock: 0 };
  if (raw.stock_mode === "on_demand") {
    variant.stockMode = "sob_demanda";
    variant.stock = null;
    const lead = cents(raw.lead_days);
    if (lead) variant.leadDays = lead;
    return variant;
  }
  if (raw.can_buy !== true) return variant;
  const inventory = isRecord(raw.inventory) ? raw.inventory : null;
  const available = inventory ? (cents(inventory.qty_available) ?? 0) - (cents(inventory.qty_reserved) ?? 0) : null;
  variant.stock = available === null ? UNTRACKED_LIMIT : Math.max(1, available);
  return variant;
}

function toSpecs(raw: unknown): Spec[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!isRecord(item)) return [];
    const label = text(item.label);
    const value = text(item.value);
    return label && value ? [{ label, value }] : [];
  });
}

function toFacets(raw: unknown): Product["facets"] {
  const facets: Product["facets"] = {};
  if (!isRecord(raw)) return facets;
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string" && value) facets[key] = value;
    else if (Array.isArray(value)) {
      const list = value.filter((item): item is string => typeof item === "string" && Boolean(item));
      if (list.length) facets[key] = list;
    }
  }
  return facets;
}

export function toProduct(raw: unknown): Product | null {
  if (!isRecord(raw)) return null;
  const slug = text(raw.slug);
  const kind = line(raw.line);
  const name = text(raw.name);
  const category = text(raw.category_slug);
  if (!slug || !kind || !name || !category) return null;
  const variants = (Array.isArray(raw.variants) ? raw.variants : [])
    .map(toVariant)
    .filter((item): item is Variant => item !== null);
  if (!variants.length) return null;
  const images = (Array.isArray(raw.images) ? raw.images : [])
    .filter(isRecord)
    .sort((a, b) => (cents(a.sort_order) ?? 0) - (cents(b.sort_order) ?? 0))
    .flatMap((image) => {
      const src = imageUrl(image.url);
      return src ? [{ src, alt: text(image.alt) || name }] : [];
    });
  if (!images.length) images.push({ src: imageUrl(raw.image_url) || lineImage[kind], alt: text(raw.image_alt) || name });
  return {
    id: slug,
    slug,
    name,
    descriptor: text(raw.descriptor),
    category,
    line: kind,
    short: text(raw.short),
    description: text(raw.description),
    badge: text(raw.badge) || null,
    featuredRank: cents(raw.featured_rank) ?? 0,
    images,
    facets: toFacets(raw.facets),
    specs: toSpecs(raw.specs),
    variants,
    related: [],
  };
}

/** Sem lista de relacionadas na API, relaciona até quatro peças da mesma categoria. */
function relate(products: Product[]): Product[] {
  return products.map((product) => ({
    ...product,
    related: products
      .filter((item) => item.category === product.category && item.id !== product.id)
      .slice(0, 4)
      .map((item) => item.id),
  }));
}

async function listSlugs(): Promise<string[]> {
  const slugs: string[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const data = await apiFetch<{ items?: unknown; total?: unknown }>(`/products?page=${page}&page_size=${PAGE_SIZE}`);
    const items = Array.isArray(data?.items) ? data.items : [];
    items.forEach((item) => {
      const slug = isRecord(item) ? text(item.slug) : "";
      if (slug) slugs.push(slug);
    });
    const total = typeof data?.total === "number" ? data.total : 0;
    if (items.length < PAGE_SIZE || slugs.length >= total) break;
  }
  return slugs;
}

async function mapLimited<T, R>(list: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(list.length);
  let next = 0;
  async function worker() {
    while (next < list.length) {
      const index = next;
      next += 1;
      results[index] = await task(list[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return results;
}

export async function fetchRemoteCatalog(): Promise<{ categories: Category[]; products: Product[] }> {
  const [rawCategories, slugs] = await Promise.all([apiFetch<unknown>("/categories"), listSlugs()]);
  const categories = (Array.isArray(rawCategories) ? rawCategories : [])
    .map(toCategory)
    .filter((item): item is Category => item !== null);
  const details = await mapLimited(slugs, DETAIL_CONCURRENCY, (slug) =>
    apiFetch<unknown>(`/products/${encodeURIComponent(slug)}`),
  );
  const products = details.map(toProduct).filter((item): item is Product => item !== null);
  return { categories, products: relate(products) };
}

function sessionOwner(): string {
  const account = readAccount();
  return account?.id || account?.email || "";
}

export const CATALOG_CACHE_KEY = "dl-catalog";
/** Prazo da cópia do catálogo na aba. Depois dele, a página espera a API. */
export const CATALOG_CACHE_MS = 10 * 60_000;

type CatalogCache = { owner: string; at: number; categories: Category[]; products: Product[] };

function readCache(owner: string, now = Date.now()): Omit<CatalogCache, "owner" | "at"> | null {
  try {
    const raw = window.sessionStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const cache = JSON.parse(raw) as Partial<CatalogCache>;
    if (cache.owner !== owner || typeof cache.at !== "number" || now - cache.at > CATALOG_CACHE_MS) return null;
    if (!Array.isArray(cache.categories) || !Array.isArray(cache.products)) return null;
    return { categories: cache.categories, products: cache.products };
  } catch {
    return null;
  }
}

function writeCache(owner: string, catalog: { categories: Category[]; products: Product[] }) {
  try {
    const cache: CatalogCache = { owner, at: Date.now(), ...catalog };
    window.sessionStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* Sem sessionStorage, o catálogo vem da API a cada carga. */
  }
}

function clearCache() {
  try {
    window.sessionStorage.removeItem(CATALOG_CACHE_KEY);
  } catch {
    /* nada a limpar */
  }
}

let task: Promise<void> | null = null;

/**
 * Carrega o catálogo da conta atual. Sem sessão, o catálogo fica vazio em `guest`.
 * Com cópia recente na aba, mostra a cópia e atualiza pela API em segundo plano.
 * Não recarrega se a mesma conta já tem o catálogo, a menos que `force` seja verdadeiro.
 */
export function loadCatalog(force = false): Promise<void> {
  if (!hasSession()) {
    resetCatalog();
    return Promise.resolve();
  }
  const owner = sessionOwner();
  const current = getCatalogState();
  if (task && current.owner === owner) return task;
  if (!force && current.status === "ready" && current.owner === owner) return Promise.resolve();
  const cached = force ? null : readCache(owner);
  if (cached) setCatalogState({ status: "ready", owner, ...cached });
  else setCatalogState({ status: "loading", owner, ...(current.owner === owner ? {} : { categories: [], products: [] }) });
  const run = fetchRemoteCatalog()
    .then((catalog) => {
      if (getCatalogState().owner !== owner) return;
      setCatalogState({ status: "ready", ...catalog });
      writeCache(owner, catalog);
    })
    .catch(() => {
      if (getCatalogState().owner !== owner || getCatalogState().status === "ready") return;
      setCatalogState({ status: hasSession() ? "error" : "guest" });
    })
    .finally(() => {
      if (task === run) task = null;
    });
  task = run;
  return run;
}

export function resetCatalog(): void {
  task = null;
  clearCache();
  setCatalogState({ status: "guest", owner: "", categories: [], products: [] });
}
