import { formatPrice } from "@/shared/format";

export function OrderSummary({ summary }) {
  const freight = summary.shipping == null ? "A definir" : formatPrice(summary.shipping);
  return (
    <aside className="summary">
      <h2>Resumo</h2>
      {summary.lines.map((line) => (
        <div className="summary-row" key={line.key}>
          <span>
            {line.qty} × {line.name}
            {line.label ? `, ${line.label}` : ""}
          </span>
          <span>{formatPrice(line.total)}</span>
        </div>
      ))}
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
    </aside>
  );
}
