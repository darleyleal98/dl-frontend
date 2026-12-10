"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { FilterSheet } from "@/features/catalog/components/FilterSheet";
import { IconGrid, IconList, IconSort } from "@/features/shell/components/Icons";
import { facetOptions, filterProducts, sortProducts } from "@/features/catalog/queries";
import type { Category, Product } from "@/features/catalog/types";
import { Img, useTx } from "@/features/shell/i18n";
import { asset } from "@/shared/asset";

type Selection = Record<string, string[]>;

export function CatalogView({ category, products }: { category: Category; products: Product[] }) {
  const tx = useTx();
  const [sort, setSort] = useState("destaque");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [selected, setSelected] = useState<Selection>({});
  const [view, setView] = useState("grade");
  const [visible, setVisible] = useState(6);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState<{ sort: string; min: string; max: string; selected: Selection }>({
    sort: "destaque",
    min: "",
    max: "",
    selected: {},
  });
  const first = useRef(true);
  const trigger = useRef<HTMLButtonElement>(null);
  const selectedKey = JSON.stringify(selected);

  const groups = useMemo(
    () =>
      category.filters.map((group) => ({
        key: group.key,
        label: group.label,
        options: facetOptions(products, group.key).map((option) => ({
          value: option,
          label: option,
        })),
      })),
    [category, products]
  );

  const active =
    (min ? 1 : 0) +
    (max ? 1 : 0) +
    Object.values(selected).reduce((count, list) => count + (list?.length || 0), 0);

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

  const closeSheet = useCallback(() => {
    setOpen(false);
    trigger.current?.focus();
  }, []);

  const filtered = useMemo(
    () =>
      sortProducts(
        filterProducts(products, { min: query.min, max: query.max, attrs: query.selected }),
        query.sort
      ),
    [products, query]
  );

  const sheetCount = useMemo(
    () => filterProducts(products, { min, max, attrs: selected }).length,
    [products, min, max, selectedKey]
  );

  function toggle(key: string, value: string) {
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
        <p className="kicker">{tx(category.eyebrow)}</p>
        <h1>{tx(category.name)}</h1>
        <p className="lede">{tx(category.description)}</p>
        {category.sign ? <p>{tx(category.sign)}</p> : null}
      </header>
      <Img className="banner" src={asset(category.image)} alt={category.imageAlt} />

      <div className="catalog">
        <div className="catalog-bar">
          <button
            className="bar-btn with-icon"
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => setOpen(true)}
            ref={trigger}
          >
            <IconSort />
            {active ? tx("Filtros · {count}", { count: active }) : tx("Filtros")}
          </button>

          <p className="fine" aria-live="polite">
            {loading ? tx("Atualizando") : null}
          </p>

          <div className="view-toggle" role="group" aria-label={tx("Visualização")}>
            <button
              className="icon-btn"
              type="button"
              aria-label={tx("Ver em grade")}
              aria-pressed={view === "grade"}
              onClick={() => setView("grade")}
            >
              <IconGrid />
            </button>
            <button
              className="icon-btn"
              type="button"
              aria-label={tx("Ver em lista")}
              aria-pressed={view === "lista"}
              onClick={() => setView("lista")}
            >
              <IconList />
            </button>
          </div>
        </div>

        {open ? (
          <FilterSheet
            id="filtros"
            sort={sort}
            onSort={setSort}
            min={min}
            max={max}
            onMin={setMin}
            onMax={setMax}
            groups={groups}
            selected={selected}
            onToggle={toggle}
            onClear={clearFilters}
            onClose={closeSheet}
            active={active}
            total={sheetCount}
          />
        ) : null}

        {filtered.length === 0 ? (
          <p className="empty">{tx("Nenhuma peça com esses critérios.")}</p>
        ) : (
          <div className={`product-grid${view === "lista" ? " is-list" : ""}`}>
            {filtered.slice(0, visible).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {visible < filtered.length ? (
          <div className="more">
            <button className="btn-ghost" type="button" onClick={loadMore} disabled={loading}>
              {tx("Ver mais")}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
