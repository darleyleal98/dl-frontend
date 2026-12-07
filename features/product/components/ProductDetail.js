"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { IconChevron, IconHeart } from "@/features/shell/components/Icons";
import { useStore } from "@/features/shell/providers";
import { canBuy, getCategory, isOnDemand } from "@/features/catalog/queries";
import { availabilityLabel, colorSwatches, formatPrice, variantLabel } from "@/shared/format";
import { returnPolicy } from "@/features/content/policies";

function findVariant(product, options) {
  return product.variants.find((variant) =>
    Object.entries(options).every(([key, value]) => variant.options[key] === value)
  );
}

export function ProductDetail({ product, related }) {
  const category = getCategory(product.category);
  const initial = product.variants.find((item) => canBuy(item)) || product.variants[0];
  const [variantId, setVariantId] = useState(initial.id);
  const [qty, setQty] = useState(1);
  const [image, setImage] = useState(0);
  const [added, setAdded] = useState(false);
  const [panel, setPanel] = useState("descricao");
  const [openOption, setOpenOption] = useState(null);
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
    setOpenOption(null);
  }

  function stockFor(name, value) {
    const next = { ...variant.options, [name]: value };
    const match = findVariant(product, next);
    if (!match) return 0;
    if (isOnDemand(match)) return 1;
    return match.stock;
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
            <Link href={category.line === "casa" ? "/house" : `/category/${category.slug}`}>
              {category.lineLabel}
            </Link>
          </li>
          {category.nav === category.lineLabel ? null : (
            <li>
              <span className="crumb-sep" aria-hidden="true">/</span>
              <Link href={`/category/${category.slug}`}>{category.nav}</Link>
            </li>
          )}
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
          <p className="fine" style={{ marginTop: "0.8rem" }}>
            {availabilityLabel(variant)}
            {variantLabel(variant) ? ` · ${variantLabel(variant)}` : ""}
          </p>

          {optionNames.map((name) => {
            const values = [...new Set(product.variants.map((item) => item.options[name]).filter(Boolean))];
            if (values.length < 2) return null;
            const current = variant.options[name];
            const expanded = openOption === name;
            return (
              <div className="option-block" key={name}>
                <button
                  className="option-trigger"
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenOption(expanded ? null : name)}
                >
                  <span className="option-name">{name}</span>
                  <span className="option-current">
                    {colorSwatches[current] ? (
                      <span className="swatch" style={{ background: colorSwatches[current] }} />
                    ) : null}
                    {current}
                    <IconChevron open={expanded} />
                  </span>
                </button>
                {expanded ? (
                  <div className="option-row" role="listbox" aria-label={name}>
                    {values.map((value) => {
                      const selected = current === value;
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
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}

          <div className="qty-row">
            <div className="qty">
              <button type="button" aria-label="Diminuir quantidade" onClick={() => setQty((value) => Math.max(1, value - 1))} disabled={qty <= 1}>
                –
              </button>
              <span>{qty}</span>
              <button
                type="button"
                aria-label="Aumentar quantidade"
                onClick={() =>
                  setQty((value) => Math.min(isOnDemand(variant) ? 99 : variant.stock || 1, value + 1))
                }
                disabled={!isOnDemand(variant) && qty >= variant.stock}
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
              <Link className="btn" href="/cart">
                Ver a sacola
              </Link>
            ) : (
              <button className="btn" type="button" onClick={onAdd} disabled={!canBuy(variant)}>
                {canBuy(variant) ? "Adicionar à sacola" : "Indisponível"}
              </button>
            )}
          </div>

          <div className="tabs" role="tablist" aria-label="Sobre a peça">
            <button
              type="button"
              role="tab"
              aria-selected={panel === "descricao"}
              className={panel === "descricao" ? "is-selected" : undefined}
              onClick={() => setPanel("descricao")}
            >
              Descrição
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={panel === "trocas"}
              className={panel === "trocas" ? "is-selected" : undefined}
              onClick={() => setPanel("trocas")}
            >
              Trocas e devoluções
            </button>
          </div>
          {panel === "descricao" ? (
            <div role="tabpanel">
              <p className="lede">{product.description}</p>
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
          ) : (
            <div className="tab-copy" role="tabpanel">
              {returnPolicy.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {isOnDemand(variant) ? (
                <p>Esta peça é feita sob encomenda. O prazo de feitura é de {variant.leadDays} dias, somado ao da entrega.</p>
              ) : null}
            </div>
          )}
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
