"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { hasSession, loginPath } from "@/features/account/session";
import { IconHeart } from "@/features/shell/components/Icons";
import { useStore } from "@/features/shell/providers";
import { entryVariant } from "@/features/catalog/queries";
import type { Product } from "@/features/catalog/types";
import { Img, useTx } from "@/features/shell/i18n";
import { asset } from "@/shared/asset";
import { formatPrice } from "@/shared/format";

export function ProductCard({ product }: { product: Product }) {
  const tx = useTx();
  const router = useRouter();
  const { hasFavorite, toggleFavorite } = useStore();
  const variant = entryVariant(product);
  const saved = hasFavorite(product.id);

  function onFavorite() {
    if (!hasSession()) {
      router.push(loginPath(`${window.location.pathname}${window.location.search}`));
      return;
    }
    toggleFavorite(product.id);
  }

  return (
    <article className="card">
      {product.badge ? <span className="card-badge">{tx(product.badge)}</span> : null}
      <button
        className="icon-btn card-fav"
        type="button"
        aria-pressed={saved}
        aria-label={saved ? tx("Retirar {name} dos favoritos", { name: tx(product.name) }) : tx("Guardar {name}", { name: tx(product.name) })}
        onClick={onFavorite}
      >
        <IconHeart filled={saved} />
      </button>
      <Link href={`/product/${product.slug}`}>
        <div className="card-media">
          <Img src={asset(product.images[0].src)} alt={product.images[0].alt} />
        </div>
        <div className="card-copy">
          <p className="card-descriptor">{tx(product.descriptor)}</p>
          <h3 className="card-name">{tx(product.name)}</h3>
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
