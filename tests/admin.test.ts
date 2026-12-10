import { describe, expect, it } from "vitest";
import { isAdminRole } from "@/features/admin/access";
import { imageFileIssue, MAX_IMAGE_BYTES } from "@/features/admin/api";
import { friendlyAdminError } from "@/features/admin/errors";
import { isLive, parseSection, plainText, readSections, sectionPatch } from "@/features/admin/home";
import { ApiError } from "@/shared/api/client";
import { setOnline } from "./setup";

describe("painel", () => {
  it("libera admin e superadmin e recusa cliente", () => {
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole(" superadmin ")).toBe(true);
    expect(isAdminRole("cliente")).toBe(false);
    expect(isAdminRole("customer")).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
  });

  it("remove HTML ao ler a seção e ignora tipo desconhecido", () => {
    expect(plainText("  <script>alert(1)</script> Olá  ")).toBe("alert(1) Olá");
    const section = parseSection({
      id: "s1",
      component_type: "editorial_text",
      title_i18n: { pt: "<b>Casa</b>", en: "Home" },
      payload: { body_i18n: { pt: "<img src=x onerror=alert(1)>Texto", en: "" } },
      status: "published",
      position: 2,
    });
    expect(section?.title_i18n.pt).toBe("Casa");
    expect(section && "body_i18n" in section.payload ? section.payload.body_i18n.pt : "").toBe("Texto");
    expect(parseSection({ id: "s2", component_type: "html" })).toBeNull();
    const list = readSections({ sections: [section, { id: "nope" }] });
    expect(list).toHaveLength(1);
  });

  it("publica só a seção no prazo e grava só o campo alterado", () => {
    const section = parseSection({
      id: "s1",
      component_type: "editorial_text",
      title_i18n: { pt: "Casa", en: "" },
      payload: { body_i18n: { pt: "Texto", en: "" } },
      status: "draft",
    });
    expect(section && isLive(section)).toBe(false);
    const published = { ...section!, status: "published" as const };
    expect(isLive(published, Date.parse("2026-06-01T00:00:00Z"))).toBe(true);
    expect(isLive({ ...published, publish_at: "2026-12-01T00:00:00Z" }, Date.parse("2026-06-01T00:00:00Z"))).toBe(false);
    expect(sectionPatch(section!, published)).toEqual({ status: "published" });
  });

  it("aceita JPG, PNG e WebP até 5 MB", () => {
    expect(imageFileIssue(null)).toBe("Escolha uma imagem.");
    expect(imageFileIssue(new File(["a"], "foto.png", { type: "image/png" }))).toBeNull();
    expect(imageFileIssue(new File(["a"], "foto.gif", { type: "image/gif" }))).toBe("Use JPG, PNG ou WebP.");
    expect(imageFileIssue(new File(["a"], "foto.gif", { type: "image/png" }))).toBe("Use JPG, PNG ou WebP.");
    const big = new File([new Uint8Array(MAX_IMAGE_BYTES + 1)], "foto.webp", { type: "image/webp" });
    expect(imageFileIssue(big)).toBe("A imagem deve ter até 5 MB.");
  });

  it("traduz erro do painel sem citar a rede quando há conexão", () => {
    setOnline(true);
    expect(friendlyAdminError(new ApiError(403, { error: { code: "forbidden", message: "api" } }, "Falha"))).toBe(
      "Você não tem permissão para esta ação.",
    );
    expect(friendlyAdminError(new TypeError("Failed to fetch"))).toBe("Não foi possível concluir. Tente de novo.");
    setOnline(false);
    expect(friendlyAdminError(new TypeError("Failed to fetch"))).toBe("Sem conexão. Verifique a rede.");
    setOnline(true);
  });
});
