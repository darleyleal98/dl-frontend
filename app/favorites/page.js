"use client";

import Link from "next/link";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { useStore } from "@/features/shell/providers";

export default function FavoritesPage() {
  const { favoriteProducts, ready } = useStore();

  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Favoritos</h1>
        <p className="lede">Peças guardadas neste navegador.</p>
      </header>
      {!ready ? <p className="loading-state">Carregando</p> : null}
      {ready && favoriteProducts.length === 0 ? (
        <div className="empty">
          <p>Nenhuma peça guardada.</p>
          <div className="actions" style={{ justifyContent: "center" }}>
            <Link className="btn" href="/house">
              Explore Casa.
            </Link>
          </div>
        </div>
      ) : null}
      <div className="product-grid">
        {favoriteProducts.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
