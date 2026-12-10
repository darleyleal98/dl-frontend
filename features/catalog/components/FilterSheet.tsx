"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { IconMenu } from "@/features/shell/components/Icons";
import { useTx } from "@/features/shell/i18n";

export const sortOptions = [
  { value: "destaque", label: "Destaque" },
  { value: "mais-vendidos", label: "Mais vendidos" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
  { value: "nome", label: "Nome" },
];

type FilterGroup = { key: string; label: string; options: { value: string; label: string }[] };

export function FilterSheet({
  id,
  sort,
  onSort,
  min,
  max,
  onMin,
  onMax,
  groups,
  selected,
  onToggle,
  onClear,
  onClose,
  active,
  total,
}: {
  id: string;
  sort: string;
  onSort: (value: string) => void;
  min: string;
  max: string;
  onMin: (value: string) => void;
  onMax: (value: string) => void;
  groups: FilterGroup[];
  selected: Record<string, string[]>;
  onToggle: (key: string, value: string) => void;
  onClear: () => void;
  onClose: () => void;
  active: number;
  total: number;
}) {
  const tx = useTx();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    close.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  // O teclado é tratado no painel, para o Escape não fechar também a busca atrás dele.
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = panel.current?.querySelectorAll<HTMLElement>("button, input");
    if (!focusable?.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="sheet"
      onKeyDown={onKey}
      onPointerDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-titulo`}
        ref={panel}
      >
        <header className="sheet-head">
          <h2 id={`${id}-titulo`}>{tx("Filtros")}</h2>
          <button
            className="icon-btn"
            type="button"
            aria-label={tx("Fechar filtros")}
            onClick={onClose}
            ref={close}
          >
            <IconMenu open />
          </button>
        </header>

        <div className="sheet-body">
          <fieldset>
            <legend>{tx("Ordenar")}</legend>
            {sortOptions.map((option) => (
              <label className="check" key={option.value}>
                <input
                  type="radio"
                  name={`${id}-ordenar`}
                  checked={sort === option.value}
                  onChange={() => onSort(option.value)}
                />
                <span>{tx(option.label)}</span>
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>{tx("Preço")}</legend>
            <div className="filter-row">
              <label className="field">
                <span>{tx("Mínimo")}</span>
                <input
                  inputMode="numeric"
                  value={min}
                  onChange={(event) => onMin(event.target.value.replace(/[^\d]/g, ""))}
                />
              </label>
              <label className="field">
                <span>{tx("Máximo")}</span>
                <input
                  inputMode="numeric"
                  value={max}
                  onChange={(event) => onMax(event.target.value.replace(/[^\d]/g, ""))}
                />
              </label>
            </div>
          </fieldset>

          {groups.map((group) => (
            <fieldset key={group.key}>
              <legend>{tx(group.label)}</legend>
              {group.options.map((option) => (
                <label className="check" key={option.value}>
                  <input
                    type="checkbox"
                    checked={selected[group.key]?.includes(option.value) || false}
                    onChange={() => onToggle(group.key, option.value)}
                  />
                  <span>{tx(option.label)}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </div>

        <footer className="sheet-foot">
          <button className="text-btn" type="button" onClick={onClear} disabled={!active}>
            {tx("Limpar")}
          </button>
          <button className="btn" type="button" onClick={onClose}>
            {tx(total === 1 ? "Ver {total} peça" : "Ver {total} peças", { total })}
          </button>
        </footer>
      </div>
    </div>
  );
}
