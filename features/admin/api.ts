import {
  blankSection,
  parseSection,
  readOptions,
  readSections,
  type CatalogOption,
  type ComponentType,
  type HomeSection,
  type SectionStatus,
} from "@/features/admin/home";
import { apiFetch, apiUpload } from "@/shared/api/client";
import { safeMediaFolder } from "@/shared/security";

export type MediaAsset = {
  id: string;
  public_url: string;
  content_type: string;
  byte_size: number;
  width: number | null;
  height: number | null;
  folder: string;
  created_at: string;
};

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function imageFileIssue(file: File | null): string | null {
  if (!file) return "Escolha uma imagem.";
  const extension = file.name.toLowerCase().split(".").pop() || "";
  if (!ALLOWED.has(file.type) || !["jpg", "jpeg", "png", "webp"].includes(extension)) {
    return "Use JPG, PNG ou WebP.";
  }
  if (file.size > MAX_IMAGE_BYTES) return "A imagem deve ter até 5 MB.";
  return null;
}

export async function uploadMedia(file: File, folder = "home"): Promise<MediaAsset> {
  const form = new FormData();
  form.set("file", file);
  const data = await apiUpload<unknown>(
    `/admin/media/upload?folder=${encodeURIComponent(safeMediaFolder(folder))}`,
    form,
  );
  if (!isMediaAsset(data)) throw new Error("Não foi possível enviar a imagem.");
  return data;
}

function isMediaAsset(value: unknown): value is MediaAsset {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<MediaAsset>;
  return typeof item.id === "string" && typeof item.public_url === "string";
}

export async function fetchHomeSections() {
  return readSections(await apiFetch<unknown>("/admin/home/sections"));
}

export async function fetchPublicHome() {
  return readSections(await apiFetch<unknown>("/home", { auth: false }));
}

function createdSection(data: unknown, position: number): HomeSection | null {
  const direct = parseSection(data, position);
  const wrapped =
    data && typeof data === "object" && "section" in data
      ? parseSection((data as { section: unknown }).section, position)
      : null;
  const parsed = direct || wrapped;
  if (!parsed) return null;
  const source = direct ? data : (data as { section: unknown }).section;
  const status: SectionStatus =
    source && typeof source === "object" && "status" in source ? parsed.status : "draft";
  return { ...parsed, status, position };
}

export async function createHomeSection(type: ComponentType, position: number) {
  const data = await apiFetch<unknown>("/admin/home/sections", {
    method: "POST",
    body: blankSection(type, position),
  });
  const parsed = createdSection(data, position);
  if (parsed) return parsed;
  throw new Error("Não foi possível concluir. Tente de novo.");
}

export async function duplicateHomeSection(section: HomeSection, position: number): Promise<HomeSection> {
  const { id: _id, ...copy } = section;
  const data = await apiFetch<unknown>("/admin/home/sections", {
    method: "POST",
    body: { ...copy, status: "draft", position },
  });
  const parsed = createdSection(data, position);
  if (!parsed) throw new Error("Não foi possível concluir. Tente de novo.");
  return { ...parsed, status: "draft" };
}

export async function patchHomeSection(id: string, body: Record<string, unknown>) {
  if (!Object.keys(body).length) return null;
  const data = await apiFetch<unknown>(`/admin/home/sections/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body,
  });
  return parseSection(data);
}

export async function reorderHomeSections(orderedIds: string[]) {
  await apiFetch("/admin/home/reorder", {
    method: "PATCH",
    body: { ordered_ids: orderedIds },
  });
}

export async function fetchAdminOptions(kind: "products" | "categories" | "collections"): Promise<CatalogOption[]> {
  return readOptions(await apiFetch<unknown>(`/admin/${kind}`));
}
