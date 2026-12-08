import type { ShippingMethod } from "@/features/checkout/services";
import { formatPrice } from "@/shared/format";

type Summary = {
  lines: { key: string; name: string; label: string; qty: number; total: number }[];
  shipping: number | null;
  subtotal: number;
  total: number;
  method: ShippingMethod | null;
};

export function OrderSummary({ summary }: { summary: Summary }) {
  const freight = summary.shipping == null ? "A definir" : formatPrice(summary.shipping);
  return (
    <aside className="summary">
      <h2>Resumo</h2>
      <div className="summary-lines">
        {summary.lines.map((line) => (
          <div className="summary-line" key={line.key}>
            <span className="summary-piece">
              {line.name}
              <span className="summary-qty">
                {line.qty}
                {line.label ? ` · ${line.label}` : ""}
              </span>
            </span>
            <span className="summary-value">{formatPrice(line.total)}</span>
          </div>
        ))}
      </div>
      <div className="summary-figures">
        <div className="summary-row">
          <span>Subtotal</span>
          <span>{formatPrice(summary.subtotal)}</span>
        </div>
        <div className="summary-row">
          <span>Frete</span>
          <span>{freight}</span>
        </div>
        <div className="summary-total">
          <span>Total</span>
          <span>{formatPrice(summary.total)}</span>
        </div>
      </div>
    </aside>
  );
}
