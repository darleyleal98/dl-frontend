"use client";

import Link from "next/link";
import { CatalogGate } from "@/features/catalog/components/CatalogGate";
import { CatalogView } from "@/features/catalog/components/CatalogView";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import {
  getCatalogCategories,
  getCategory,
  getFeatured,
  getProduct,
  getProductsByCategory,
  getRelated,
} from "@/features/catalog/queries";
import { useCatalog } from "@/features/catalog/useCatalog";
import { ProductDetail } from "@/features/product/components/ProductDetail";
import { useTx } from "@/features/shell/i18n";

export function FeaturedProducts() {
  useCatalog();
  return (
    <CatalogGate>
      <div className="product-grid">
        {getFeatured().map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </CatalogGate>
  );
}

export function HouseCatalog() {
  const tx = useTx();
  useCatalog();
  const groups = getCatalogCategories()
    .filter((category) => category.line === "casa")
    .map((category) => ({ category, products: getProductsByCategory(category.slug) }))
    .filter((group) => group.products.length);

  return (
    <CatalogGate>
      {groups.length ? null : <p className="empty">{tx("Nenhuma peça nesta linha.")}</p>}
      {groups.map(({ category, products }) => (
        <section className="group" key={category.slug}>
          <header className="group-head">
            <h2>{tx(category.nav)}</h2>
            <Link className="text-link" href={`/category/${category.slug}`}>
              {tx("Conheça a seleção.")}
            </Link>
          </header>
          <div className="product-grid">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ))}
    </CatalogGate>
  );
}

export function CategoryCatalog({ slug }: { slug: string }) {
  const tx = useTx();
  useCatalog();
  const category = getCategory(slug);

  return (
    <CatalogGate framed>
      {category ? (
        <CatalogView category={category} products={getProductsByCategory(slug)} />
      ) : (
        <div className="wrap page">
          <p className="empty">{tx("Categoria não encontrada.")}</p>
        </div>
      )}
    </CatalogGate>
  );
}

export function ProductCatalog({ slug }: { slug: string }) {
  const tx = useTx();
  useCatalog();
  const product = getProduct(slug);

  return (
    <CatalogGate framed>
      {product ? (
        <ProductDetail product={product} related={getRelated(product)} />
      ) : (
        <div className="wrap page">
          <p className="empty">{tx("Peça não encontrada.")}</p>
        </div>
      )}
    </CatalogGate>
  );
}
