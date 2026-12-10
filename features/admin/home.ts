export const componentTypes = [
  "hero_banner",
  "editorial_text",
  "image_section",
  "product_carousel",
  "collection_grid",
  "category_section",
  "promotional_banner",
  "line_cards",
] as const;

export type ComponentType = (typeof componentTypes)[number];

export type SectionStatus = "draft" | "published" | "archived";

export type I18nText = { pt: string; en: string };

export type HeroPayload =
  | { banner_slug: string }
  | {
      image_asset_id: string;
      image_url: string;
      alt_i18n: I18nText;
      link_url?: string;
      cta_i18n?: I18nText;
    };

export type EditorialPayload = { body_i18n: I18nText };

export type ImagePayload = {
  image_asset_id: string;
  image_url: string;
  alt_i18n: I18nText;
  link_url?: string;
  align?: "left" | "center" | "right";
};

export type SlugPayload = { product_slugs: string[] } | { collection_slugs: string[] } | { category_slugs: string[] };

export type PromoPayload = {
  image_asset_id: string;
  image_url: string;
  alt_i18n: I18nText;
  link_url: string;
  cta_i18n?: I18nText;
};

export type LinePayload = { lines: ("casa" | "vestuario")[] };

export type SectionPayload =
  | HeroPayload
  | EditorialPayload
  | ImagePayload
  | { product_slugs: string[] }
  | { collection_slugs: string[] }
  | { category_slugs: string[] }
  | PromoPayload
  | LinePayload;

export type HomeSection = {
  id: string;
  component_type: ComponentType;
  title_i18n: I18nText;
  subtitle_i18n: I18nText;
  description_i18n: I18nText;
  payload: SectionPayload;
  position: number;
  status: SectionStatus;
  publish_at: string | null;
  unpublish_at: string | null;
};

export type CatalogOption = { slug: string; label: string };

export const typeLabels: Record<ComponentType, string> = {
  hero_banner: "Banner",
  editorial_text: "Texto",
  image_section: "Imagem",
  product_carousel: "Produtos",
  collection_grid: "Coleções",
  category_section: "Categorias",
  promotional_banner: "Promoção",
  line_cards: "Linhas",
};

export const statusLabels: Record<SectionStatus, string> = {
  draft: "Rascunho",
  published: "Publicado",
  archived: "Arquivado",
};

const typeSet = new Set<string>(componentTypes);

export function plainText(value: string) {
  return value.replace(/<[^>]*>/g, "").trim();
}

export function emptyText(): I18nText {
  return { pt: "", en: "" };
}

export function emptyPayload(type: ComponentType): SectionPayload {
  if (type === "hero_banner") return { banner_slug: "" };
  if (type === "editorial_text") return { body_i18n: emptyText() };
  if (type === "image_section") {
    return { image_asset_id: "", image_url: "", alt_i18n: emptyText(), align: "center" };
  }
  if (type === "product_carousel") return { product_slugs: [] };
  if (type === "collection_grid") return { collection_slugs: [] };
  if (type === "category_section") return { category_slugs: [] };
  if (type === "promotional_banner") {
    return { image_asset_id: "", image_url: "", alt_i18n: emptyText(), link_url: "" };
  }
  return { lines: ["casa", "vestuario"] };
}

export function blankSection(type: ComponentType, position: number): Omit<HomeSection, "id"> {
  return {
    component_type: type,
    title_i18n: emptyText(),
    subtitle_i18n: emptyText(),
    description_i18n: emptyText(),
    payload: emptyPayload(type),
    position,
    status: "draft",
    publish_at: null,
    unpublish_at: null,
  };
}

function asObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readText(value: unknown): I18nText {
  if (typeof value === "string") return { pt: plainText(value), en: "" };
  const item = asObject(value);
  if (!item) return emptyText();
  return {
    pt: typeof item.pt === "string" ? plainText(item.pt) : "",
    en: typeof item.en === "string" ? plainText(item.en) : "",
  };
}

function readStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string").map(plainText).filter(Boolean);
}

function readPayload(type: ComponentType, value: unknown): SectionPayload {
  const item = asObject(value) || {};
  if (type === "editorial_text") return { body_i18n: readText(item.body_i18n) };
  if (type === "product_carousel") return { product_slugs: readStrings(item.product_slugs) };
  if (type === "collection_grid") return { collection_slugs: readStrings(item.collection_slugs) };
  if (type === "category_section") return { category_slugs: readStrings(item.category_slugs) };
  if (type === "line_cards") {
    const lines = readStrings(item.lines).filter((line): line is "casa" | "vestuario" => line === "casa" || line === "vestuario");
    return { lines: lines.length ? lines : ["casa", "vestuario"] };
  }
  if (type === "hero_banner" && typeof item.banner_slug === "string" && !item.image_url) {
    return { banner_slug: plainText(item.banner_slug) };
  }
  if (type === "hero_banner" || type === "image_section" || type === "promotional_banner") {
    const align = item.align === "left" || item.align === "right" || item.align === "center" ? item.align : "center";
    const image = {
      image_asset_id: typeof item.image_asset_id === "string" ? item.image_asset_id : "",
      image_url: typeof item.image_url === "string" ? item.image_url : "",
      alt_i18n: readText(item.alt_i18n),
      link_url: typeof item.link_url === "string" ? plainText(item.link_url) : "",
    };
    if (type === "image_section") return { ...image, align };
    if (type === "promotional_banner") {
      return { ...image, link_url: image.link_url, cta_i18n: readText(item.cta_i18n) };
    }
    if (!image.image_url && typeof item.banner_slug === "string") return { banner_slug: plainText(item.banner_slug) };
    return { ...image, cta_i18n: readText(item.cta_i18n) };
  }
  return emptyPayload(type);
}

function readStatus(value: unknown): SectionStatus {
  if (value === "published" || value === "archived" || value === "draft") return value;
  return "published";
}

export function parseSection(value: unknown, index = 0): HomeSection | null {
  const item = asObject(value);
  if (!item || typeof item.id !== "string") return null;
  const component_type = typeSet.has(String(item.component_type)) ? (item.component_type as ComponentType) : null;
  if (!component_type) return null;
  const title = item.title_i18n != null ? readText(item.title_i18n) : readText(item.title);
  return {
    id: item.id,
    component_type,
    title_i18n: title,
    subtitle_i18n: item.subtitle_i18n != null ? readText(item.subtitle_i18n) : readText(item.subtitle),
    description_i18n: item.description_i18n != null ? readText(item.description_i18n) : readText(item.description),
    payload: readPayload(component_type, item.payload),
    position: typeof item.position === "number" ? item.position : index,
    status: readStatus(item.status),
    publish_at: typeof item.publish_at === "string" ? item.publish_at : null,
    unpublish_at: typeof item.unpublish_at === "string" ? item.unpublish_at : null,
  };
}

export function readSections(data: unknown): HomeSection[] {
  const source = Array.isArray(data)
    ? data
    : asObject(data)?.sections ?? asObject(data)?.items ?? [];
  if (!Array.isArray(source)) return [];
  return source
    .map((item, index) => parseSection(item, index))
    .filter((item): item is HomeSection => Boolean(item))
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

export function readOptions(data: unknown): CatalogOption[] {
  const object = asObject(data);
  const source = Array.isArray(data)
    ? data
    : object?.items ?? object?.products ?? object?.categories ?? object?.collections ?? object?.data ?? [];
  if (!Array.isArray(source)) return [];
  const options: CatalogOption[] = [];
  for (const entry of source) {
    const item = asObject(entry);
    if (!item) continue;
    const slug = typeof item.slug === "string" ? item.slug : "";
    if (!slug) continue;
    const label =
      typeof item.name === "string"
        ? item.name
        : typeof item.title === "string"
          ? item.title
          : typeof item.nav === "string"
            ? item.nav
            : slug;
    options.push({ slug, label: plainText(label) || slug });
  }
  return options;
}

export function sectionThumb(section: HomeSection): string {
  const payload = section.payload as { image_url?: string };
  return typeof payload.image_url === "string" ? payload.image_url : "";
}

export function sectionPatch(previous: HomeSection, next: HomeSection): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (previous.component_type !== next.component_type) body.component_type = next.component_type;
  if (JSON.stringify(previous.title_i18n) !== JSON.stringify(next.title_i18n)) body.title_i18n = next.title_i18n;
  if (JSON.stringify(previous.subtitle_i18n) !== JSON.stringify(next.subtitle_i18n)) body.subtitle_i18n = next.subtitle_i18n;
  if (JSON.stringify(previous.description_i18n) !== JSON.stringify(next.description_i18n)) {
    body.description_i18n = next.description_i18n;
  }
  if (JSON.stringify(previous.payload) !== JSON.stringify(next.payload)) body.payload = next.payload;
  if (previous.status !== next.status) body.status = next.status;
  if (previous.publish_at !== next.publish_at) body.publish_at = next.publish_at;
  if (previous.unpublish_at !== next.unpublish_at) body.unpublish_at = next.unpublish_at;
  return body;
}

export function isLive(section: HomeSection, now = Date.now()) {
  if (section.status !== "published") return false;
  if (section.publish_at) {
    const start = Date.parse(section.publish_at);
    if (!Number.isNaN(start) && start > now) return false;
  }
  if (section.unpublish_at) {
    const end = Date.parse(section.unpublish_at);
    if (!Number.isNaN(end) && end <= now) return false;
  }
  return true;
}

export function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toIsoUtc(local: string) {
  if (!local.trim()) return null;
  const date = new Date(local);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}
