"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import { IconHeart } from "@/components/Icons";
import { useStore } from "@/components/Providers";
import { getCategory } from "@/lib/catalog";
import { availabilityLabel, colorSwatches, formatPrice, variantLabel } from "@/lib/format";

function findVariant(product, options) {
  return product.variants.find((variant) =>
    Object.entries(options).every(([key, value]) => variant.options[key] === value)
  );
}

export function ProductDetail({ product, related }) {
  const category = getCategory(product.category);
  const initial = product.variants.find((variant) => variant.stock > 0) || product.variants[0];
  const [variantId, setVariantId] = useState(initial.id);
  const [qty, setQty] = useState(1);
  const [image, setImage] = useState(0);
  const [added, setAdded] = useState(false);
  const { add, hasFavorite, toggleFavorite } = useStore();
  const saved = hasFavorite(product.id);

  const variant = product.variants.find((item) => item.id === variantId) || initial;
  const optionNames = useMemo(
    () => [...new Set(product.variants.flatMap((item) => Object.keys(item.options)))],
    [product]
  );

  function choose(name, value) {
    const next = { ...variant.options, [name]: value };
    const exact = findVariant(product, next);
    const partial = product.variants.find((item) => item.options[name] === value);
    const match = exact || partial;
    if (!match) return;
    setVariantId(match.id);
    setQty(1);
    setAdded(false);
  }

  function stockFor(name, value) {
    const next = { ...variant.options, [name]: value };
    const match = findVariant(product, next);
    return match ? match.stock : 0;
  }

  function onAdd() {
    const ok = add(product.id, variant.id, qty);
    if (ok) setAdded(true);
  }

  return (
    <div className="wrap">
      <nav className="crumbs" aria-label="Caminho">
        <ol>
          <li>
            <Link href="/">Início</Link>
          </li>
          <li>
            <span className="crumb-sep" aria-hidden="true">/</span>
            <Link href={category.line === "casa" ? "/casa" : `/categoria/${category.slug}`}>
              {category.lineLabel}
            </Link>
          </li>
          <li>
            <span className="crumb-sep" aria-hidden="true">/</span>
            <Link href={`/categoria/${category.slug}`}>{category.nav}</Link>
          </li>
          <li>
            <span className="crumb-sep" aria-hidden="true">/</span>
            <span aria-current="page">{product.name}</span>
          </li>
        </ol>
      </nav>

      <article className="product">
        <div className="gallery">
          <div className="gallery-main">
            <img src={product.images[image].src} alt={product.images[image].alt} />
          </div>
          {product.images.length > 1 ? (
            <div className="thumbs">
              {product.images.map((item, index) => (
                <button
                  key={item.src}
                  type="button"
                  className={index === image ? "is-selected" : undefined}
                  onClick={() => setImage(index)}
                  aria-label={`Imagem ${index + 1} de ${product.name}`}
                  aria-current={index === image ? "true" : undefined}
                >
                  <img src={item.src} alt="" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="product-info">
          <p className="kicker kicker-left">
            <span>Darley Leal</span>
            <span className="brand-dot" aria-hidden="true" />
            <span>{category.lineLabel}</span>
          </p>
          <h1 className="product-name">{product.name}</h1>
          <p className="card-descriptor" style={{ marginTop: "0.7rem" }}>
            {product.descriptor}
          </p>
          <span className="filete" style={{ marginLeft: 0 }} />
          <p className="price">
            {variant.compareAt && variant.compareAt > variant.price ? (
              <s>{formatPrice(variant.compareAt)}</s>
            ) : null}
            <span>{formatPrice(variant.price)}</span>
          </p>
          <p className="lede">{product.description}</p>
          <p className="fine" style={{ marginTop: "0.8rem" }}>
            {availabilityLabel(variant.stock)}
            {variantLabel(variant) ? ` · ${variantLabel(variant)}` : ""}
          </p>

          {optionNames.map((name) => (
            <div className="option-block" key={name}>
              <p>{name}</p>
              <div className="option-row" role="listbox" aria-label={name}>
                {[...new Set(product.variants.map((item) => item.options[name]).filter(Boolean))].map(
                  (value) => {
                    const selected = variant.options[name] === value;
                    const stock = stockFor(name, value);
                    return (
                      <button
                        key={value}
                        type="button"
                        className={`option${selected ? " is-selected" : ""}${stock === 0 ? " is-out" : ""}`}
                        aria-pressed={selected}
                        onClick={() => choose(name, value)}
                      >
                        {colorSwatches[value] ? (
                          <span className="swatch" style={{ background: colorSwatches[value] }} />
                        ) : null}
                        {value}
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          ))}

          <div className="qty-row">
            <div className="qty">
              <button type="button" aria-label="Diminuir quantidade" onClick={() => setQty((value) => Math.max(1, value - 1))} disabled={qty <= 1}>
                –
              </button>
              <span>{qty}</span>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                onClick={() => setQty((value) => Math.min(variant.stock || 1, value + 1))}
                disabled={qty >= variant.stock}
              >
                +
              </button>
            </div>
            <button
              className="icon-btn"
              type="button"
              aria-pressed={saved}
              aria-label={saved ? "Retirar dos favoritos" : "Guardar nos favoritos"}
              onClick={() => toggleFavorite(product.id)}
            >
              <IconHeart filled={saved} />
            </button>
          </div>

          <div className="buybar">
            {added ? (
              <Link className="btn" href="/carrinho">
                Ver a sacola
              </Link>
            ) : (
              <button className="btn" type="button" onClick={onAdd} disabled={variant.stock < 1}>
                {variant.stock < 1 ? "Indisponível" : "Adicionar à sacola"}
              </button>
            )}
          </div>

          {product.specs.length > 0 ? (
            <dl className="specs">
              {product.specs.map((spec) => (
                <div key={spec.label}>
                  <dt>{spec.label}</dt>
                  <dd>{spec.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <p className="fine note">Peça demonstrativa. Nome e valor ilustrativos. Disponibilidade simulada.</p>
        </div>
      </article>

      {related.length > 0 ? (
        <section className="section">
          <header className="section-head">
            <h2>Peças próximas</h2>
          </header>
          <div className="product-grid">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
