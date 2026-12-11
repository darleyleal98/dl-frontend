"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { CatalogGate } from "@/features/catalog/components/CatalogGate";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { useCatalog } from "@/features/catalog/useCatalog";
import { searchProducts } from "@/features/catalog/queries";
import { searchPath } from "@/features/search/actions";
import { useTx } from "@/features/shell/i18n";

export function SearchResults() {
  const tx = useTx();
  const params = useSearchParams();
  const router = useRouter();
  useCatalog();
  const q = params.get("q") || "";
  const results = q.trim() ? searchProducts(q) : [];

  return (
    <>
      <header className="page-intro">
        <h1>{tx("Busca")}</h1>
        <p className="lede">{q.trim() ? `“${q.trim()}”` : tx("Escreva um nome ou uma categoria.")}</p>
      </header>
      <form
        className="search-form"
        style={{ marginBottom: "2.5rem" }}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          router.push(searchPath(String(data.get("q") || "")));
        }}
      >
        <label className="field">
          <span>{tx("Nome ou categoria")}</span>
          <input key={q} name="q" defaultValue={q} />
        </label>
        <button className="btn" type="submit">
          {tx("Buscar")}
        </button>
      </form>
      <CatalogGate>
        {q.trim() && results.length === 0 ? <p className="empty">{tx("Nenhuma peça encontrada.")}</p> : null}
        <div className="product-grid">
          {results.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </CatalogGate>
    </>
  );
}
