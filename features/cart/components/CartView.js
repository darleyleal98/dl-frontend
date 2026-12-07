"use client";

import Link from "next/link";
import { isOnDemand } from "@/features/catalog/queries";
import { useStore } from "@/features/shell/providers";
import { formatPrice, totals, variantLabel } from "@/shared/format";

export function CartView() {
  const { cart, ready, setQty, remove } = useStore();
  const values = totals(cart);

  if (!ready) return <p className="loading-state">Carregando</p>;

  if (cart.length === 0) {
    return (
      <div className="page-intro">
        <h1>Sacola vazia</h1>
        <p className="lede">Nenhuma peça por aqui.</p>
        <div className="actions" style={{ justifyContent: "center" }}>
          <Link className="btn" href="/house">
            Continuar na casa
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-layout">
      <div>
        {cart.map((line) => (
          <article className="cart-line" key={`${line.productId}-${line.variantId}`}>
            <img src={line.product.images[0].src} alt="" />
            <div>
              <p className="card-descriptor">{line.product.descriptor}</p>
              <h2 className="card-name" style={{ paddingLeft: 0 }}>
                <Link href={`/product/${line.product.slug}`}>{line.product.name}</Link>
              </h2>
              {variantLabel(line.variant) ? <p className="fine">{variantLabel(line.variant)}</p> : null}
              <div className="line-actions">
                <div className="qty">
                  <button
                    type="button"
                    aria-label={`Diminuir ${line.product.name}`}
                    onClick={() => setQty(line.productId, line.variantId, line.qty - 1)}
                    disabled={line.qty <= 1}
                  >
                    –
                  </button>
                  <span>{line.qty}</span>
                  <button
                    type="button"
                    aria-label={`Aumentar ${line.product.name}`}
                    onClick={() => setQty(line.productId, line.variantId, line.qty + 1)}
                    disabled={!isOnDemand(line.variant) && line.qty >= line.variant.stock}
                  >
                    +
                  </button>
                </div>
                <button className="text-btn" type="button" onClick={() => remove(line.productId, line.variantId)}>
                  Retirar
                </button>
              </div>
            </div>
            <p className="price">{formatPrice(line.lineTotal)}</p>
          </article>
        ))}
      </div>
      <aside className="summary">
        <h2>Resumo</h2>
        <div className="summary-row">
          <span>Subtotal</span>
          <span>{formatPrice(values.subtotal)}</span>
        </div>
        <div className="summary-row">
          <span>Entrega ilustrativa</span>
          <span>{formatPrice(values.shipping)}</span>
        </div>
        <div className="summary-total">
          <span>Total simulado</span>
          <span>{formatPrice(values.total)}</span>
        </div>
        <p className="fine">A entrega e o total são simulados. Nenhum pagamento é processado.</p>
        <Link className="btn" href="/checkout">
          Seguir
        </Link>
        <Link className="btn-ghost" href="/house">
          Continuar
        </Link>
      </aside>
    </div>
  );
}
