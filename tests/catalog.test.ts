import { describe, expect, it } from "vitest";
import {
  canBuy,
  entryVariant,
  filterProducts,
  getCategory,
  getFeatured,
  getProduct,
  getProductsByCategory,
  getRelated,
  priceOf,
  searchProducts,
  sortProducts,
} from "@/features/catalog/queries";
import { searchPath } from "@/features/search/actions";

describe("catálogo", () => {
  it("encontra categoria, peça e busca sem acento", () => {
    expect(getCategory("casa-velas")?.nav).toBe("Velas");
    expect(getProduct("vetiver")?.name).toBe("Vetiver");
    expect(getProduct("nao-existe")).toBeNull();
    expect(searchProducts("fragrancia").map((item) => item.category)).toContain("casa-fragrancias");
    expect(searchProducts("   ")).toEqual([]);
  });

  it("separa sob demanda de estoque e escolhe a variante comprável", () => {
    const vetiver = getProduct("vetiver");
    const amber = getProduct("amber-wood");
    expect(vetiver).not.toBeNull();
    expect(amber).not.toBeNull();
    expect(canBuy(vetiver!.variants[0])).toBe(true);
    expect(canBuy({ ...amber!.variants[0], stock: 0, stockMode: undefined })).toBe(false);
    expect(entryVariant(amber!).id).toBe("150-ml");
    expect(priceOf(amber!)).toBe(18600);
  });

  it("filtra, ordena e relaciona peças da mesma casa", () => {
    const candles = getProductsByCategory("casa-velas");
    const expensive = filterProducts(candles, { min: 200 });
    expect(expensive.every((item) => priceOf(item) >= 20000)).toBe(true);
    const byName = sortProducts(candles, "nome");
    expect(byName.map((item) => item.name)).toEqual([...byName.map((item) => item.name)].sort((a, b) => a.localeCompare(b, "pt-BR")));
    const related = getRelated(getProduct("vetiver"));
    expect(related.map((item) => item.id)).toContain("amber-wood");
    expect(getFeatured().every((item) => item.featuredRank > 0)).toBe(true);
  });

  it("monta a busca sem sair do site", () => {
    expect(searchPath("")).toBe("/search");
    expect(searchPath(" vela ")).toBe("/search?q=vela");
    expect(searchPath("a&b")).toBe("/search?q=a%26b");
  });
});
