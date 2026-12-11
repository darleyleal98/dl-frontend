"use client";

import Link from "next/link";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { useTx } from "@/features/shell/i18n";
import { useStore } from "@/features/shell/providers";
import { LoadingState } from "@/features/shell/components/LoadingState";

export default function FavoritesPage() {
  const tx = useTx();
  const { favoriteProducts, ready } = useStore();

  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>{tx("Favoritos")}</h1>
        <p className="lede">{tx("Peças guardadas neste navegador.")}</p>
      </header>
      {!ready ? <LoadingState /> : null}
      {ready && favoriteProducts.length === 0 ? (
        <div className="empty">
          <p>{tx("Nenhuma peça guardada.")}</p>
          <div className="actions" style={{ justifyContent: "center" }}>
            <Link className="btn" href="/house">
              {tx("Explore Casa.")}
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
