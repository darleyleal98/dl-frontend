import { getCategories } from "@/features/catalog/queries";

export const LAYOUT_KEY = "dl-layout";
export const LAYOUT_EVENT = "dl-layout-changed";

export type LayoutLink = {
  id: string;
  href: string;
  label: string;
};

export type SectionId = "menu" | "preferences" | "account" | "about";

export type Layout = Record<SectionId, LayoutLink[]>;

export const sections: { id: SectionId; label: string }[] = [
  { id: "menu", label: "Menu" },
  { id: "preferences", label: "Preferências" },
  { id: "account", label: "Minha conta" },
  { id: "about", label: "Sobre" },
];

const houseLinks: LayoutLink[] = getCategories()
  .filter((category) => category.line === "casa")
  .map((category) => ({
    id: category.slug,
    href: `/category/${category.slug}`,
    label: category.nav,
  }));

const catalog: LayoutLink[] = [
  { id: "home", href: "/", label: "Início" },
  { id: "news", href: "/", label: "Novidades" },
  { id: "wear", href: "/category/vestuario", label: "Vestir" },
  { id: "house", href: "/house", label: "Casa" },
  ...houseLinks,
  { id: "preferences", href: "/preferences", label: "Preferências" },
  { id: "account", href: "/account", label: "Informações da conta" },
  { id: "appearance", href: "/preferences/appearance", label: "Aparência" },
  { id: "language", href: "/preferences/language", label: "Idioma" },
  { id: "favorites", href: "/favorites", label: "Favoritos" },
  { id: "cart", href: "/cart", label: "Sacola" },
  { id: "brand", href: "/about", label: "Sobre Darley Leal" },
  { id: "curation", href: "/curation", label: "Curadoria" },
  { id: "contact", href: "/contact", label: "Contato" },
  { id: "policies", href: "/policies", label: "Informações" },
];

const byId = new Map(catalog.map((link) => [link.id, link]));

export function defaultLayout(): Layout {
  return {
    menu: ["home", "news", "wear", "house", ...houseLinks.map((link) => link.id)].map((id) => byId.get(id)!),
    preferences: ["account", "appearance", "language"].map((id) => byId.get(id)!),
    account: ["preferences", "favorites", "cart"].map((id) => byId.get(id)!),
    about: ["contact", "policies"].map((id) => byId.get(id)!),
  };
}

function isSection(value: string): value is SectionId {
  return sections.some((section) => section.id === value);
}

export function readLayout(): Layout {
  if (typeof window === "undefined") return defaultLayout();
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (!raw) return defaultLayout();
    const data = JSON.parse(raw) as Partial<Record<SectionId, string[]>>;
    const layout = emptyLayout();
    const seen = new Set<string>();
    for (const section of sections) {
      const ids = data[section.id];
      if (!Array.isArray(ids)) continue;
      for (const id of ids) {
        if (typeof id !== "string" || seen.has(id)) continue;
        const link = byId.get(id);
        if (!link) continue;
        seen.add(id);
        layout[section.id].push(link);
      }
    }
    if (!seen.has("preferences")) {
      const link = byId.get("preferences");
      if (link) layout.account.unshift(link);
    }
    return layout;
  } catch {
    return defaultLayout();
  }
}

export function writeLayout(layout: Layout) {
  const stored: Record<SectionId, string[]> = {
    menu: [],
    preferences: [],
    account: [],
    about: [],
  };
  for (const section of sections) stored[section.id] = layout[section.id].map((link) => link.id);
  localStorage.setItem(LAYOUT_KEY, JSON.stringify(stored));
  window.dispatchEvent(new Event(LAYOUT_EVENT));
}

export function availableLinks(layout: Layout): LayoutLink[] {
  const placed = new Set(sections.flatMap((section) => layout[section.id].map((link) => link.id)));
  return catalog.filter((link) => !placed.has(link.id));
}

export function placeLink(layout: Layout, id: string, section: SectionId, index: number): Layout {
  if (!isSection(section)) return layout;
  const current = findLink(layout, id);
  const link = current?.link ?? byId.get(id);
  if (!link) return layout;
  const next = removeLink(layout, id);
  let at = index;
  if (current && current.section === section && current.index < index) at -= 1;
  const list = next[section].slice();
  list.splice(Math.max(0, Math.min(at, list.length)), 0, link);
  return { ...next, [section]: list };
}

export function unplaceLink(layout: Layout, id: string): Layout {
  return removeLink(layout, id);
}

function emptyLayout(): Layout {
  return { menu: [], preferences: [], account: [], about: [] };
}

function findLink(layout: Layout, id: string) {
  for (const section of sections) {
    const index = layout[section.id].findIndex((link) => link.id === id);
    if (index >= 0) return { section: section.id, index, link: layout[section.id][index] };
  }
  return null;
}

function removeLink(layout: Layout, id: string): Layout {
  const next = emptyLayout();
  for (const section of sections) next[section.id] = layout[section.id].filter((link) => link.id !== id);
  return next;
}
