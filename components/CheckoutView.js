"use client";

import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/components/Providers";
import { formatPrice, totals, variantLabel } from "@/lib/format";

const STATES = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
];

const EMPTY = {
  nome: "",
  email: "",
  telefone: "",
  cep: "",
  endereco: "",
  cidade: "",
  uf: "",
  pagamento: "",
  cartao: "",
  validade: "",
  codigo: "",
  titular: "",
};

export function CheckoutView() {
  const { cart, ready, clearCart } = useStore();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(null);
  const values = totals(cart);

  function setField(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function validate() {
    const next = {};
    if (!form.nome.trim()) next.nome = "Informe o nome.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = "Informe um e-mail válido.";
    if (form.telefone.replace(/\D/g, "").length < 8) next.telefone = "Informe o telefone.";
    if (form.cep.replace(/\D/g, "").length !== 8) next.cep = "O CEP precisa de 8 números.";
    if (!form.endereco.trim()) next.endereco = "Informe o endereço.";
    if (!form.cidade.trim()) next.cidade = "Informe a cidade.";
    if (!form.uf) next.uf = "Informe o estado.";
    if (!form.pagamento) next.pagamento = "Escolha uma forma ilustrativa.";
    if (form.pagamento === "cartao") {
      if (form.cartao.replace(/\D/g, "").length < 13) next.cartao = "Número ilustrativo incompleto.";
      if (!form.titular.trim()) next.titular = "Informe o nome impresso.";
      if (!/^\d{2}\/\d{2}$/.test(form.validade)) next.validade = "Use mês e ano, como 08/28.";
      if (form.codigo.replace(/\D/g, "").length < 3) next.codigo = "Informe o código.";
    }
    return next;
  }

  function submit(event) {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) {
      document.getElementById(first)?.focus();
      return;
    }
    const snapshot = {
      id: `DL-${String(Math.floor(1000 + Math.random() * 9000))}`,
      lines: cart.map((line) => ({
        name: line.product.name,
        label: variantLabel(line.variant),
        qty: line.qty,
        total: line.lineTotal,
      })),
      total: values.total,
      cidade: form.cidade,
      uf: form.uf,
      pagamento: form.pagamento,
    };
    clearCart();
    setForm(EMPTY);
    setDone(snapshot);
  }

  if (!ready) return <p className="loading-state">Carregando</p>;

  if (done) {
    return (
      <div className="page-intro">
        <p className="kicker">Pedido ilustrativo</p>
        <h1>Registro feito neste navegador.</h1>
        <p className="lede">
          Número {done.id}. Nenhum pagamento foi processado e nenhum dado de cartão foi guardado.
        </p>
        <div className="prose" style={{ marginTop: "2rem" }}>
          {done.lines.map((line) => (
            <p key={`${line.name}-${line.label}`}>
              {line.qty} × {line.name}
              {line.label ? `, ${line.label}` : ""} — {formatPrice(line.total)}
            </p>
          ))}
          <p>
            Total simulado {formatPrice(done.total)}. Entrega ilustrativa para {done.cidade}, {done.uf}.
          </p>
        </div>
        <Link className="btn" href="/">
          Voltar ao início
        </Link>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="page-intro">
        <h1>Nada para fechar</h1>
        <p className="lede">A sacola está vazia.</p>
        <div className="actions" style={{ justifyContent: "center" }}>
          <Link className="btn" href="/casa">
            Ver a casa
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="checkout" onSubmit={submit} noValidate>
      <div className="stack">
        <section>
          <h2>Comprador</h2>
          <div className="form-grid" style={{ marginTop: "1rem" }}>
            <label className="field span-2">
              <span>Nome</span>
              <input id="nome" value={form.nome} onChange={(event) => setField("nome", event.target.value)} />
              {errors.nome ? <small className="form-error">{errors.nome}</small> : null}
            </label>
            <label className="field">
              <span>E-mail</span>
              <input id="email" type="email" value={form.email} onChange={(event) => setField("email", event.target.value)} />
              {errors.email ? <small className="form-error">{errors.email}</small> : null}
            </label>
            <label className="field">
              <span>Telefone</span>
              <input id="telefone" inputMode="tel" value={form.telefone} onChange={(event) => setField("telefone", event.target.value)} />
              {errors.telefone ? <small className="form-error">{errors.telefone}</small> : null}
            </label>
          </div>
        </section>

        <section>
          <h2>Entrega</h2>
          <div className="form-grid" style={{ marginTop: "1rem" }}>
            <label className="field">
              <span>CEP</span>
              <input id="cep" inputMode="numeric" value={form.cep} onChange={(event) => setField("cep", event.target.value)} />
              {errors.cep ? <small className="form-error">{errors.cep}</small> : null}
            </label>
            <label className="field">
              <span>Cidade</span>
              <input id="cidade" value={form.cidade} onChange={(event) => setField("cidade", event.target.value)} />
              {errors.cidade ? <small className="form-error">{errors.cidade}</small> : null}
            </label>
            <label className="field span-2">
              <span>Endereço</span>
              <input id="endereco" value={form.endereco} onChange={(event) => setField("endereco", event.target.value)} />
              {errors.endereco ? <small className="form-error">{errors.endereco}</small> : null}
            </label>
            <label className="field">
              <span>Estado</span>
              <select id="uf" value={form.uf} onChange={(event) => setField("uf", event.target.value)}>
                <option value="">Selecionar</option>
                {STATES.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
              {errors.uf ? <small className="form-error">{errors.uf}</small> : null}
            </label>
          </div>
        </section>

        <section>
          <h2>Pagamento ilustrativo</h2>
          {["cartao", "pix", "boleto"].map((method) => (
            <label className="pay-option" key={method}>
              <input
                type="radio"
                name="pagamento"
                value={method}
                checked={form.pagamento === method}
                onChange={() => setField("pagamento", method)}
              />
              <span>
                {method === "cartao" ? "Cartão" : method === "pix" ? "Pix" : "Boleto"}
                <span className="fine"> — sem processamento</span>
              </span>
            </label>
          ))}
          {errors.pagamento ? <p className="form-error">{errors.pagamento}</p> : null}

          {form.pagamento === "cartao" ? (
            <div className="form-grid pay-panel">
              <label className="field span-2">
                <span>Número</span>
                <input id="cartao" inputMode="numeric" autoComplete="off" value={form.cartao} onChange={(event) => setField("cartao", event.target.value)} />
                {errors.cartao ? <small className="form-error">{errors.cartao}</small> : null}
              </label>
              <label className="field span-2">
                <span>Nome impresso</span>
                <input id="titular" autoComplete="off" value={form.titular} onChange={(event) => setField("titular", event.target.value)} />
                {errors.titular ? <small className="form-error">{errors.titular}</small> : null}
              </label>
              <label className="field">
                <span>Validade</span>
                <input id="validade" placeholder="08/28" autoComplete="off" value={form.validade} onChange={(event) => setField("validade", event.target.value)} />
                {errors.validade ? <small className="form-error">{errors.validade}</small> : null}
              </label>
              <label className="field">
                <span>Código</span>
                <input id="codigo" inputMode="numeric" autoComplete="off" value={form.codigo} onChange={(event) => setField("codigo", event.target.value)} />
                {errors.codigo ? <small className="form-error">{errors.codigo}</small> : null}
              </label>
              <p className="fine span-2">Estes campos não são enviados nem guardados.</p>
            </div>
          ) : null}
          {form.pagamento === "pix" ? (
            <p className="fine pay-panel">O código entra quando houver integração. Nada é gerado agora.</p>
          ) : null}
          {form.pagamento === "boleto" ? (
            <p className="fine pay-panel">O boleto entra quando houver integração. Nada é gerado agora.</p>
          ) : null}
          <button className="btn" type="submit" style={{ marginTop: "1.25rem" }}>
            Registrar pedido ilustrativo
          </button>
        </section>
      </div>

      <aside className="summary">
        <h2>Resumo</h2>
        {cart.map((line) => (
          <div className="summary-row" key={`${line.productId}-${line.variantId}`}>
            <span>
              {line.qty} × {line.product.name}
              {variantLabel(line.variant) ? `, ${variantLabel(line.variant)}` : ""}
            </span>
            <span>{formatPrice(line.lineTotal)}</span>
          </div>
        ))}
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
        <Link className="text-link" href="/carrinho">
          Voltar à sacola
        </Link>
      </aside>
    </form>
  );
}
