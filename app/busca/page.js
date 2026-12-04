import { ProductCard } from "@/components/ProductCard";
import { searchProducts } from "@/lib/catalog";
import { pieceCount } from "@/lib/format";

export const metadata = {
  title: "Busca",
  robots: { index: false, follow: false },
};

export default async function SearchPage({ searchParams }) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q : "";
  const results = q.trim() ? searchProducts(q) : [];

  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Busca</h1>
        <p className="lede">
          {q.trim() ? `“${q.trim()}” · ${pieceCount(results.length)}` : "Escreva um nome ou uma categoria."}
        </p>
      </header>
      <form className="search-form" action="/busca" style={{ marginBottom: "2.5rem" }}>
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
    </div>
  );
}
