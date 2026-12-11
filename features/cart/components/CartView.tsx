"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { hasSession, loginPath } from "@/features/account/session";
import { isOnDemand } from "@/features/catalog/queries";
import { useStore } from "@/features/shell/providers";
import { useTx } from "@/features/shell/i18n";
import { asset } from "@/shared/asset";
import { formatPrice, totals, variantLabel } from "@/shared/format";
import { LoadingState } from "@/features/shell/components/LoadingState";

export function CartView() {
  const tx = useTx();
  const router = useRouter();
  const { cart, ready, setQty, remove } = useStore();
  const values = totals(cart);

  if (!ready) return <LoadingState />;

  if (cart.length === 0) {
    return (
      <div className="page-intro">
        <h1>{tx("Sacola vazia")}</h1>
        <p className="lede">{tx("Nenhuma peça por aqui.")}</p>
        <div className="actions" style={{ justifyContent: "center" }}>
          <Link className="btn" href="/house">
            {tx("Continuar comprando")}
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
            <img src={asset(line.product.images[0].src)} alt="" />
            <div>
              <p className="card-descriptor">{tx(line.product.descriptor)}</p>
              <h2 className="card-name" style={{ paddingLeft: 0 }}>
                <Link href={`/product/${line.product.slug}`}>{tx(line.product.name)}</Link>
              </h2>
              {variantLabel(line.variant) ? (
                <p className="fine">
                  {Object.values(line.variant.options)
                    .filter(Boolean)
                    .map((value) => tx(String(value)))
                    .join(", ")}
                </p>
              ) : null}
              <div className="line-actions">
                <div className="qty">
                  <button
                    type="button"
                    aria-label={tx("Diminuir {name}", { name: tx(line.product.name) })}
                    onClick={() => setQty(line.productId, line.variantId, line.qty - 1)}
                    disabled={line.qty <= 1}
                  >
                    –
                  </button>
                  <span>{line.qty}</span>
                  <button
                    type="button"
                    aria-label={tx("Aumentar {name}", { name: tx(line.product.name) })}
                    onClick={() => setQty(line.productId, line.variantId, line.qty + 1)}
                    disabled={!isOnDemand(line.variant) && line.qty >= (line.variant.stock ?? 0)}
                  >
                    +
                  </button>
                </div>
                <button className="text-btn" type="button" onClick={() => remove(line.productId, line.variantId)}>
                  {tx("Retirar")}
                </button>
              </div>
            </div>
            <p className="price">{formatPrice(line.lineTotal)}</p>
          </article>
        ))}
      </div>
      <aside className="summary">
        <h2>{tx("Resumo")}</h2>
        <div className="summary-row">
          <span>{tx("Subtotal")}</span>
          <span>{formatPrice(values.subtotal)}</span>
        </div>
        <div className="summary-row">
          <span>{tx("Frete")}</span>
          <span>{formatPrice(values.shipping)}</span>
        </div>
        <div className="summary-total">
          <span>{tx("Total")}</span>
          <span>{formatPrice(values.total)}</span>
        </div>
        <Link
          className="btn"
          href="/checkout"
          onClick={(event) => {
            if (hasSession()) return;
            event.preventDefault();
            router.push(loginPath("/checkout"));
          }}
        >
          {tx("Continuar")}
        </Link>
        <Link className="btn-ghost" href="/house">
          {tx("Continuar comprando")}
        </Link>
      </aside>
    </div>
  );
}
