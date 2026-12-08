"use client";

import Link from "next/link";
import { IconHeart } from "@/features/shell/components/Icons";
import { useStore } from "@/features/shell/providers";
import { entryVariant } from "@/features/catalog/queries";
import type { Product } from "@/features/catalog/types";
import { asset } from "@/shared/asset";
import { formatPrice } from "@/shared/format";

export function ProductCard({ product }: { product: Product }) {
  const { hasFavorite, toggleFavorite } = useStore();
  const variant = entryVariant(product);
  const saved = hasFavorite(product.id);

  return (
    <article className="card">
      {product.badge ? <span className="card-badge">{product.badge}</span> : null}
      <button
        className="icon-btn card-fav"
        type="button"
        aria-pressed={saved}
        aria-label={saved ? `Retirar ${product.name} dos favoritos` : `Guardar ${product.name}`}
        onClick={() => toggleFavorite(product.id)}
      >
        <IconHeart filled={saved} />
      </button>
      <Link href={`/product/${product.slug}`}>
        <div className="card-media">
          <img src={asset(product.images[0].src)} alt={product.images[0].alt} />
        </div>
        <div className="card-copy">
          <p className="card-descriptor">{product.descriptor}</p>
          <h3 className="card-name">{product.name}</h3>
          <p className="price">
            {variant.compareAt && variant.compareAt > variant.price ? (
              <s>{formatPrice(variant.compareAt)}</s>
            ) : null}
            <span>{formatPrice(variant.price)}</span>
          </p>
        </div>
      </Link>
    </article>
  );
}
