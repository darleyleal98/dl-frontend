import { describe, expect, it } from "vitest";
import { registerMessage } from "@/features/contact/actions";
import { translate } from "@/features/shell/i18n";
import { formatPrice, totals } from "@/shared/format";
import { asset } from "@/shared/asset";

describe("interface", () => {
  it("traduz a chave e troca o número", () => {
    expect(translate("pt", "Favoritos")).toBe("Favoritos");
    expect(translate("en", "Favoritos")).toBe("Favorites");
    expect(translate("en", "Sacola, {count} itens", { count: 2 })).toBe("Bag, 2 items");
    expect(translate("en", "Texto ainda sem mapa")).toBe("Texto ainda sem mapa");
  });

  it("formata preço em real e soma o frete ilustrativo", () => {
    expect(formatPrice(18600)).toContain("186,00");
    expect(formatPrice(18600)).toContain("R$");
    expect(totals([{ lineTotal: 1000 }]).shipping).toBe(3200);
    expect(totals([]).total).toBe(0);
  });

  it("mantém caminho interno de imagem", () => {
    expect(asset("/images/hero-casa.jpg")).toBe("/images/hero-casa.jpg");
    expect(asset("https://example.com/a.jpg")).toBe("https://example.com/a.jpg");
  });

  it("corta contato longo e exige os três campos", async () => {
    const empty = await registerMessage(null, new FormData());
    expect(empty.ok).toBe(false);
    const form = new FormData();
    form.set("nome", "Ana");
    form.set("email", "ana@example.com");
    form.set("mensagem", `Olá. ${"a".repeat(5000)}`);
    const saved = await registerMessage(null, form);
    expect(saved.ok).toBe(true);
    if (saved.ok) expect(saved.entry.mensagem.length).toBe(2000);
  });
});
