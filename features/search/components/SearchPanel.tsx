"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { searchPath } from "@/features/search/actions";
import { useTx } from "@/features/shell/i18n";
import { asset } from "@/shared/asset";
import { CatalogGate } from "@/features/catalog/components/CatalogGate";
import { FilterSheet } from "@/features/catalog/components/FilterSheet";
import { useCatalog } from "@/features/catalog/useCatalog";
import { IconSort } from "@/features/shell/components/Icons";
import {
  filterProducts,
  getCatalogCategories,
  getProducts,
  priceOf,
  searchProducts,
  sortProducts,
} from "@/features/catalog/queries";
import { formatPrice } from "@/shared/format";

export function SearchPanel() {
  const tx = useTx();
  const router = useRouter();
  const catalog = useCatalog();
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState("destaque");
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  const cats = selected.categoria || [];
  const active = cats.length + (min ? 1 : 0) + (max ? 1 : 0);

  const groups = useMemo(
    () => [
      {
        key: "categoria",
        label: "Categoria",
        options: getCatalogCategories().map((category) => ({
          value: category.slug,
          label: category.nav,
        })),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalog]
  );

  const results = useMemo(() => {
    const base = term.trim() ? searchProducts(term) : getProducts();
    const byCategory = cats.length
      ? base.filter((product) => cats.includes(product.category))
      : base;
    return sortProducts(filterProducts(byCategory, { min, max, attrs: {} }), sort);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, cats, min, max, sort, catalog]);

  const closeSheet = useCallback(() => {
    setOpen(false);
    trigger.current?.focus();
  }, []);

  function toggle(key: string, value: string) {
    setSelected((current) => {
      const list = current[key] || [];
      const next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
      return { ...current, [key]: next };
    });
  }

  function clearFilters() {
    setSelected({});
    setMin("");
    setMax("");
    setSort("destaque");
  }

  return (
    <div id="busca" className="search-overlay" role="dialog" aria-label={tx("Busca")}>
      <form
        className="search-form"
        id="busca-form"
        onSubmit={(event) => {
          event.preventDefault();
          router.push(searchPath(term));
        }}
      >
        <label className="field">
          <span>{tx("Nome ou categoria")}</span>
          <input
            name="q"
            autoFocus
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder={tx("Vela, linho, casa")}
          />
        </label>
      </form>

      <div className="search-bar">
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
        {term.trim() ? (
          <button className="text-btn" type="submit" form="busca-form">
            {tx("Ver em página")}
          </button>
        ) : null}
      </div>

      {open ? (
        <FilterSheet
          id="busca-filtros"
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
          total={results.length}
        />
      ) : null}

      {catalog.status !== "ready" ? (
        <CatalogGate>{null}</CatalogGate>
      ) : results.length === 0 ? (
        <p className="empty">{tx("Nenhuma peça com esses critérios.")}</p>
      ) : (
        <ul className="suggest">
          {results.map((product) => (
            <li key={product.id}>
              <Link href={`/product/${product.slug}`}>
                <img src={asset(product.images[0].src)} alt="" />
                <span>
                  <span className="suggest-name">{tx(product.name)}</span>
                  <span className="suggest-meta">
                    {tx(product.descriptor)} · {formatPrice(priceOf(product))}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
