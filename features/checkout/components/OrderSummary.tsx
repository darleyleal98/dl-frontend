"use client";

import type { ShippingMethod } from "@/features/checkout/services";
import { useTx } from "@/features/shell/i18n";
import { formatPrice } from "@/shared/format";

type Summary = {
  lines: { key: string; name: string; label: string; qty: number; total: number }[];
  shipping: number | null;
  subtotal: number;
  total: number;
  method: ShippingMethod | null;
};

export function OrderSummary({ summary }: { summary: Summary }) {
  const tx = useTx();
  const freight = summary.shipping == null ? tx("A definir") : formatPrice(summary.shipping);
  return (
    <aside className="summary">
      <h2>{tx("Resumo")}</h2>
      <div className="summary-lines">
        {summary.lines.map((line) => (
          <div className="summary-line" key={line.key}>
            <span className="summary-piece">
              {tx(line.name)}
              <span className="summary-qty">
                {line.qty}
                {line.label
                  ? ` · ${line.label
                      .split(", ")
                      .map((part) => tx(part))
                      .join(", ")}`
                  : ""}
              </span>
            </span>
            <span className="summary-value">{formatPrice(line.total)}</span>
          </div>
        ))}
      </div>
      <div className="summary-figures">
        <div className="summary-row">
          <span>{tx("Subtotal")}</span>
          <span>{formatPrice(summary.subtotal)}</span>
        </div>
        <div className="summary-row">
          <span>{tx("Frete")}</span>
          <span>{freight}</span>
        </div>
        <div className="summary-total">
          <span>{tx("Total")}</span>
          <span>{formatPrice(summary.total)}</span>
        </div>
      </div>
    </aside>
  );
}
