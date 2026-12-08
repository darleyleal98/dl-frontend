"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { searchProducts } from "@/features/catalog/queries";
import { searchPath } from "@/features/search/actions";

export function SearchResults() {
  const params = useSearchParams();
  const router = useRouter();
  const q = params.get("q") || "";
  const results = q.trim() ? searchProducts(q) : [];

  return (
    <>
      <header className="page-intro">
        <h1>Busca</h1>
        <p className="lede">{q.trim() ? `“${q.trim()}”` : "Escreva um nome ou uma categoria."}</p>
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
          <span>Nome ou categoria</span>
          <input key={q} name="q" defaultValue={q} />
        </label>
        <button className="btn" type="submit">
          Buscar
        </button>
      </form>
      {q.trim() && results.length === 0 ? <p className="empty">Nenhuma peça encontrada.</p> : null}
      <div className="product-grid">
        {results.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </>
  );
}
