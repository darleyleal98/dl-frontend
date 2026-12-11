"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { fetchOrder, fetchPayment, fetchPix, toFlowError } from "@/features/payments/api";
import { PixPanel } from "@/features/payments/components/PixPanel";
import {
  cardWaitingBody,
  methodLabel,
  paymentView,
  TERMINAL_STATUSES,
  viewCopy,
  type OrderInfo,
  type PaymentInfo,
  type PaymentRef,
  type PixCode,
} from "@/features/payments/models";
import { nextPollDelay } from "@/features/payments/polling";
import { clearPaymentRef, readPaymentRef, refFromParams } from "@/features/payments/storage";
import { useTx } from "@/features/shell/i18n";
import { formatPrice } from "@/shared/format";
import { LoadingState } from "@/features/shell/components/LoadingState";

type Phase = "loading" | "ready" | "not_found" | "session" | "error";

/** Ids da URL têm prioridade. Sem ids na URL, usa o pagamento aberto deste navegador. */
function pickRef(order: string | null, transaction: string | null): PaymentRef | null {
  if (order || transaction) return refFromParams(order, transaction);
  return readPaymentRef();
}

export function PaymentStatusView() {
  const tx = useTx();
  const params = useSearchParams();
  const orderParam = params.get("order");
  const txnParam = params.get("txn");
  const [ref, setRef] = useState<PaymentRef | null>(null);
  const [phase, setPhase] = useState<Phase>("loading");
  const [order, setOrder] = useState<OrderInfo | null>(null);
  const [payment, setPayment] = useState<PaymentInfo | null>(null);
  const [issue, setIssue] = useState("");
  const [checking, setChecking] = useState(false);
  const [pollEnded, setPollEnded] = useState(false);
  const [pix, setPix] = useState<{ status: "idle" | "loading" | "ready" | "error"; data: PixCode | null }>({
    status: "idle",
    data: null,
  });
  const inFlight = useRef(false);
  const failures = useRef(0);
  const startedAt = useRef(0);

  useEffect(() => {
    const next = pickRef(orderParam, txnParam);
    setRef(next);
    if (!next) setPhase("not_found");
  }, [orderParam, txnParam]);

  const applyError = useCallback((error: unknown, keepScreen: boolean) => {
    const flow = toFlowError(error);
    if (flow.kind === "session") setPhase("session");
    else if (flow.kind === "not_found") setPhase("not_found");
    else if (keepScreen) setIssue(flow.kind === "offline" ? "Sem resposta da loja. Tentando de novo." : flow.message);
    else {
      setIssue(flow.message);
      setPhase("error");
    }
  }, []);

  const load = useCallback(async () => {
    if (!ref) return;
    setPhase("loading");
    setIssue("");
    try {
      const [nextOrder, nextPayment] = await Promise.all([fetchOrder(ref.orderId), fetchPayment(ref.transactionId)]);
      if (nextPayment.orderId !== nextOrder.id) {
        setPhase("not_found");
        return;
      }
      setOrder(nextOrder);
      setPayment(nextPayment);
      startedAt.current = Date.now();
      failures.current = 0;
      setPollEnded(false);
      setPhase("ready");
    } catch (error) {
      applyError(error, false);
    }
  }, [ref, applyError]);

  useEffect(() => {
    void load();
  }, [load]);

  const check = useCallback(async () => {
    if (!ref || inFlight.current) return;
    inFlight.current = true;
    setChecking(true);
    try {
      const next = await fetchPayment(ref.transactionId);
      if (next.orderId !== ref.orderId) {
        setPhase("not_found");
        return;
      }
      failures.current = 0;
      setIssue("");
      setPayment(next);
    } catch (error) {
      failures.current += 1;
      applyError(error, true);
    } finally {
      inFlight.current = false;
      setChecking(false);
    }
  }, [ref, applyError]);

  const pendingPix = phase === "ready" && payment?.method === "pix" && payment.status === "pending";
  const pixTransaction = pendingPix && payment ? payment.id : "";

  const loadPix = useCallback(async (transactionId: string) => {
    setPix((current) => ({ ...current, status: "loading" }));
    try {
      setPix({ status: "ready", data: await fetchPix(transactionId) });
    } catch {
      setPix((current) => ({ ...current, status: "error" }));
    }
  }, []);

  useEffect(() => {
    if (pixTransaction) void loadPix(pixTransaction);
  }, [pixTransaction, loadPix]);

  const open = phase === "ready" && payment !== null && !TERMINAL_STATUSES.has(payment.status);

  useEffect(() => {
    if (!open || pollEnded) return undefined;
    let timer = 0;
    let stopped = false;

    function schedule() {
      const delay = nextPollDelay(Date.now() - startedAt.current, failures.current);
      if (delay === null) {
        setPollEnded(true);
        return;
      }
      timer = window.setTimeout(async () => {
        if (stopped) return;
        if (document.visibilityState !== "hidden") await check();
        if (!stopped) schedule();
      }, delay);
    }

    function onVisible() {
      if (document.visibilityState === "visible") void check();
    }

    schedule();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onVisible);
    };
  }, [open, pollEnded, check]);

  useEffect(() => {
    if (!payment || !TERMINAL_STATUSES.has(payment.status)) return;
    const stored = readPaymentRef();
    if (stored?.transactionId === payment.id) clearPaymentRef();
  }, [payment]);

  if (phase === "loading") {
    return (
      <LoadingState label="Conferindo o pagamento" />
    );
  }

  if (phase === "not_found") {
    return (
      <section className="pay-status">
        <h2>{tx("Pedido não encontrado")}</h2>
        <p className="lede">{tx("Confira o link ou entre com a conta que fez o pedido.")}</p>
        <div className="actions">
          <Link className="btn" href="/">
            {tx("Voltar ao início")}
          </Link>
        </div>
      </section>
    );
  }

  if (phase === "session") {
    return (
      <section className="pay-status">
        <h2>{tx("Sessão expirada")}</h2>
        <p className="lede">{tx("Entre de novo para ver o pagamento.")}</p>
      </section>
    );
  }

  if (phase === "error" || !order || !payment) {
    return (
      <section className="pay-status">
        <h2>{tx("Falha de comunicação")}</h2>
        <p className="lede">{tx(issue || "A loja não respondeu. Tente de novo em instantes.")}</p>
        <div className="actions">
          <button className="btn" type="button" onClick={() => void load()}>
            {tx("Tentar de novo")}
          </button>
        </div>
      </section>
    );
  }

  const view = paymentView(payment.status);
  const copy = viewCopy[view];
  const terminal = TERMINAL_STATUSES.has(payment.status);
  const pending = payment.status === "pending";
  const pixCode = pix.data?.code || payment.pixCode;
  const pixQr = pix.data?.qrImage || payment.pixQrImage || payment.pixQrUrl;
  const pixExpires = pix.data?.expiresAt || payment.pixExpiresAt;
  const showPix = payment.method === "pix" && pending && Boolean(pixCode);
  const card = payment.method === "credit_card" && pending;
  const body = card ? cardWaitingBody : copy.body;

  return (
    <section className="pay-status" data-state={view} aria-busy={checking}>
      <p className="pay-order">{tx("Pedido {number}", { number: order.publicNumber || order.id.slice(0, 8) })}</p>
      <h2 role="status" aria-live="polite">
        {tx(copy.title)}
      </h2>
      <p className="lede">{tx(body)}</p>

      <dl className="pay-facts">
        <div>
          <dt>{tx("Forma de pagamento")}</dt>
          <dd>{tx(methodLabel[payment.method])}</dd>
        </div>
        <div>
          <dt>{tx("Total")}</dt>
          <dd>{formatPrice(order.totalCents)}</dd>
        </div>
        <div>
          <dt>{tx("Situação")}</dt>
          <dd>{tx(copy.title)}</dd>
        </div>
      </dl>

      {showPix ? <PixPanel code={pixCode} qrSrc={pixQr} expiresAt={pixExpires} /> : null}
      {payment.method === "pix" && pending && !pixCode && pix.status !== "loading" ? (
        <p className="form-error">{tx("O código Pix não chegou.")}</p>
      ) : null}
      {payment.method === "pix" && pending && !pixCode ? (
        <button className="text-btn" type="button" disabled={pix.status === "loading"} onClick={() => void loadPix(payment.id)}>
          {tx(pix.status === "loading" ? "Buscando o código" : "Buscar o código de novo")}
        </button>
      ) : null}

      {card && payment.checkoutUrl ? (
        <div className="pay-card">
          <a className="btn" href={payment.checkoutUrl} target="_blank" rel="noopener noreferrer">
            {tx("Pagar com cartão")}
          </a>
          <p className="fine">{tx("O cartão é digitado na página de pagamento, nunca neste site.")}</p>
        </div>
      ) : null}
      {card && !payment.checkoutUrl ? (
        <p className="form-error">{tx("A página de pagamento não chegou. Atualize o status em instantes.")}</p>
      ) : null}

      {order.items.length ? (
        <ul className="pay-items">
          {order.items.map((item, index) => (
            <li key={`${item.name}-${index}`}>
              <span>
                {item.qty} × {item.name}
                {item.label ? `, ${item.label}` : ""}
              </span>
              <span>{formatPrice(item.totalCents)}</span>
            </li>
          ))}
          <li>
            <span>{tx(order.shippingLabel || "Frete")}</span>
            <span>{formatPrice(order.shippingCents)}</span>
          </li>
        </ul>
      ) : null}

      {issue ? (
        <p className="fine" role="alert">
          {tx(issue)}
        </p>
      ) : null}
      {!terminal && pollEnded ? <p className="fine">{tx("A atualização automática parou. Atualize quando pagar.")}</p> : null}

      <div className="actions">
        {!terminal ? (
          <button className="btn-ghost" type="button" disabled={checking} onClick={() => void check()}>
            {tx(checking ? "Atualizando" : "Atualizar status")}
          </button>
        ) : null}
        {terminal && view !== "approved" ? (
          <Link className="btn" href="/cart">
            {tx("Voltar à sacola")}
          </Link>
        ) : null}
        <Link className={terminal && view === "approved" ? "btn" : "btn-ghost"} href="/">
          {tx("Voltar ao início")}
        </Link>
      </div>
    </section>
  );
}
