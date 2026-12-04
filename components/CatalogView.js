"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import { facetOptions, filterProducts, sortProducts } from "@/lib/catalog";
import { pieceCount } from "@/lib/format";

export function CatalogView({ category, products }) {
  const [sort, setSort] = useState("destaque");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [selected, setSelected] = useState({});
  const [visible, setVisible] = useState(6);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState({ sort: "destaque", min: "", max: "", selected: {} });
  const first = useRef(true);
  const selectedKey = JSON.stringify(selected);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      setQuery({ sort, min, max, selected });
      setVisible(6);
      setLoading(false);
    }, 320);
    return () => clearTimeout(timer);
  }, [sort, min, max, selectedKey]);

  const filtered = useMemo(
    () =>
      sortProducts(
        filterProducts(products, { min: query.min, max: query.max, attrs: query.selected }),
        query.sort
      ),
    [products, query]
  );

  function toggle(key, value) {
    setSelected((current) => {
      const list = current[key] || [];
      const next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
      return { ...current, [key]: next };
    });
  }

  function clearFilters() {
    setMin("");
    setMax("");
    setSelected({});
    setSort("destaque");
  }

  function loadMore() {
    setLoading(true);
    setTimeout(() => {
      setVisible((count) => count + 6);
      setLoading(false);
    }, 320);
  }

  return (
    <div className="wrap page">
      <header className="page-intro">
        <p className="kicker">Linha {category.lineLabel}</p>
        <h1>{category.name}</h1>
        <p className="lede">{category.description}</p>
      </header>
      <img className="banner" src={category.image} alt={category.imageAlt} />

      <div className="catalog">
        <aside className={`filters${open ? " is-open" : ""}`} aria-label="Filtros">
          <div className="filters-head">
            <h2>Filtrar</h2>
            <button type="button" onClick={clearFilters}>
              Limpar
            </button>
          </div>
          <label className="field">
            <span>Preço mínimo</span>
            <input
              inputMode="numeric"
              value={min}
              onChange={(event) => setMin(event.target.value.replace(/[^\d]/g, ""))}
            />
          </label>
          <label className="field">
            <span>Preço máximo</span>
            <input
              inputMode="numeric"
              value={max}
              onChange={(event) => setMax(event.target.value.replace(/[^\d]/g, ""))}
            />
          </label>
          {category.filters.map((group) => (
            <fieldset key={group.key}>
              <legend>{group.label}</legend>
              {facetOptions(products, group.key).map((option) => (
                <label className="check" key={option}>
                  <input
                    type="checkbox"
                    checked={selected[group.key]?.includes(option) || false}
                    onChange={() => toggle(group.key, option)}
                  />
                  <span>{option}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </aside>

        <div>
          <div className="catalog-bar">
            <button className="btn-ghost filter-toggle" type="button" onClick={() => setOpen((value) => !value)}>
              {open ? "Fechar filtros" : "Filtrar"}
            </button>
            <p className="fine" aria-live="polite">
              {loading ? "Atualizando" : pieceCount(filtered.length)}
            </p>
            <label className="field sort-field">
              <span>Ordenar</span>
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="destaque">Destaque</option>
                <option value="menor-preco">Menor preço</option>
                <option value="maior-preco">Maior preço</option>
                <option value="nome">Nome</option>
              </select>
            </label>
          </div>

          {filtered.length === 0 ? (
            <p className="empty">Nenhuma peça com esses critérios.</p>
          ) : (
            <div className="product-grid">
              {filtered.slice(0, visible).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {visible < filtered.length ? (
            <div className="more">
              <button className="btn-ghost" type="button" onClick={loadMore} disabled={loading}>
                Ver mais
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
