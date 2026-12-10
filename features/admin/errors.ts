import { ApiError } from "@/shared/api/client";
import { networkMessage } from "@/shared/security";

const fieldLabels: Record<string, string> = {
  title_i18n: "Título",
  "title_i18n.pt": "Título",
  subtitle_i18n: "Subtítulo",
  description_i18n: "Descrição",
  payload: "Conteúdo",
  "payload.alt_i18n": "Texto alternativo",
  "payload.alt_i18n.pt": "Texto alternativo",
  "payload.alt_i18n.en": "Texto alternativo em inglês",
  "payload.body_i18n": "Texto",
  "payload.body_i18n.pt": "Texto",
  "payload.link_url": "Link",
  "payload.image_url": "Imagem",
  "payload.banner_slug": "Banner",
  "payload.product_slugs": "Produtos",
  "payload.collection_slugs": "Coleções",
  "payload.category_slugs": "Categorias",
  "payload.lines": "Linhas",
  status: "Status",
  publish_at: "Publicar em",
  unpublish_at: "Encerrar em",
  position: "Ordem",
  component_type: "Tipo",
};

function technical(value: string) {
  return /api|http|url|firebase|localhost|status|stack|exception|token/i.test(value);
}

export function friendlyAdminError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 403) return "Você não tem permissão para esta ação.";
    if (error.status === 422) {
      const detail = error.details[0];
      const field = detail?.field ? fieldLabels[detail.field] || "Campo" : "";
      const issue = detail?.issue && !technical(detail.issue) ? detail.issue : "";
      if (field && issue) return `${field}: ${issue}`;
      if (field) return `O campo ${field} é inválido.`;
      return "Algum campo está inválido.";
    }
    if (error.status === 401) return "Entre na conta para continuar.";
    return "Não foi possível concluir. Tente de novo.";
  }
  if (error instanceof TypeError || (error instanceof Error && /failed to fetch|network|load failed/i.test(error.message))) {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    return networkMessage(offline, "Não foi possível concluir. Tente de novo.");
  }
  return "Não foi possível concluir. Tente de novo.";
}
