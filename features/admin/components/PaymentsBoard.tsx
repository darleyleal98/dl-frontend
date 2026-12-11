"use client";

import { useCallback, useEffect, useState } from "react";
import {
  cancelAdminOrder,
  fetchAdminOrders,
  fetchWebhookEvents,
  parseRefundAmount,
  paymentAdminError,
  refundTransaction,
  reprocessWebhookEvent,
  REPROCESSABLE,
  syncTransaction,
  WEBHOOK_OUTCOMES,
  type AdminOrder,
  type AdminTransaction,
  type WebhookEvent,
  type WebhookOutcome,
} from "@/features/admin/payments";
import { isUuid, methodLabel, paymentView, viewCopy, type PaymentMethod } from "@/features/payments/models";
import { DlDialog } from "@/features/shell/components/DlDialog";
import { useTx } from "@/features/shell/i18n";
import { formatPrice } from "@/shared/format";
import { LoadingState } from "@/features/shell/components/LoadingState";

const outcomeLabels: Record<WebhookOutcome, string> = {
  provider_error: "Falha do provedor",
  late_payment_needs_refund: "Pago depois do cancelamento",
  unknown_charge: "Cobrança sem pedido",
};

function when(iso: string): string {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function statusTitle(value: AdminTransaction["status"]): string {
  return value ? viewCopy[paymentView(value)].title : "Sem status";
}

type Confirm = { title: string; message: string; label: string; run: () => Promise<void> };

export function PaymentsBoard({ superadmin }: { superadmin: boolean }) {
  const tx = useTx();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersState, setOrdersState] = useState<"loading" | "ready" | "error">("loading");
  const [txnId, setTxnId] = useState("");
  const [txn, setTxn] = useState<AdminTransaction | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [outcome, setOutcome] = useState<WebhookOutcome>("provider_error");
  const [events, setEvents] = useState<WebhookEvent[]>([]);
  const [eventsState, setEventsState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState("");
  const [fieldError, setFieldError] = useState<{ txn?: string; amount?: string; reason?: string }>({});
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  const loadOrders = useCallback(async (page: number) => {
    setOrdersState("loading");
    try {
      const data = await fetchAdminOrders(page);
      setOrders((current) => (page === 1 ? data.orders : [...current, ...data.orders]));
      setOrdersTotal(data.total);
      setOrdersPage(page);
      setOrdersState("ready");
    } catch {
      setOrdersState("error");
    }
  }, []);

  const loadEvents = useCallback(async (next: WebhookOutcome) => {
    setEventsState("loading");
    try {
      setEvents(await fetchWebhookEvents(next));
      setEventsState("ready");
    } catch {
      setEventsState("error");
    }
  }, []);

  useEffect(() => {
    void loadOrders(1);
  }, [loadOrders]);

  useEffect(() => {
    void loadEvents(outcome);
  }, [outcome, loadEvents]);

  async function act(key: string, work: () => Promise<void>) {
    setBusy(key);
    try {
      await work();
    } catch (error) {
      setMessage({ title: "Não foi possível concluir", text: paymentAdminError(error) });
    } finally {
      setBusy("");
    }
  }

  function askCancel(order: AdminOrder) {
    setConfirm({
      title: "Cancelar pedido",
      message: "A cobrança também é cancelada. Pedido pago precisa de estorno.",
      label: "Cancelar pedido",
      run: () =>
        act(`cancel-${order.id}`, async () => {
          await cancelAdminOrder(order.id);
          await loadOrders(1);
          setMessage({ title: "Pedido cancelado", text: "O estoque voltou e a cobrança foi encerrada." });
        }),
    });
  }

  function onSync() {
    const id = txnId.trim();
    if (!isUuid(id)) {
      setFieldError({ txn: "Informe o id da transação." });
      return;
    }
    setFieldError({});
    void act("sync", async () => {
      setTxn(await syncTransaction(id));
    });
  }

  function askRefund() {
    if (!txn) return;
    const amount = parseRefundAmount(refundAmount);
    const reason = refundReason.trim();
    const errors: typeof fieldError = {};
    if (amount === null) errors.amount = "Use um valor como 23,00.";
    if (reason.length < 3 || reason.length > 500) errors.reason = "Informe o motivo.";
    setFieldError(errors);
    if (Object.keys(errors).length || amount === null) return;
    const target = txn;
    setConfirm({
      title: "Estornar pagamento",
      message: amount ? `Estornar ${formatPrice(amount)}.` : "Estornar o valor restante.",
      label: "Estornar",
      run: () =>
        act("refund", async () => {
          setTxn(await refundTransaction(target.id, reason, amount));
          setRefundAmount("");
          setRefundReason("");
          setMessage({ title: "Estorno pedido", text: "A situação muda quando o provedor confirmar." });
        }),
    });
  }

  function onReprocess(event: WebhookEvent) {
    void act(`event-${event.id}`, async () => {
      const result = await reprocessWebhookEvent(event.id);
      setTxn(result);
      setTxnId(result.id);
      await loadEvents(outcome);
    });
  }

  return (
    <section className="pay-admin" aria-labelledby="pay-admin-title">
      <h2 id="pay-admin-title">{tx("Pagamentos")}</h2>

      <div className="pay-admin-block">
        <h3>{tx("Pedidos")}</h3>
        {ordersState === "error" ? (
          <p className="form-error">
            {tx("Não foi possível carregar os pedidos.")}{" "}
            <button className="text-btn" type="button" onClick={() => void loadOrders(1)}>
              {tx("Tentar de novo")}
            </button>
          </p>
        ) : null}
        {ordersState === "ready" && !orders.length ? <p className="fine">{tx("Nenhum pedido.")}</p> : null}
        <ul className="pay-admin-list">
          {orders.map((order) => (
            <li key={order.id}>
              <span>
                <strong>{order.publicNumber || order.id.slice(0, 8)}</strong>
                <span className="fine">
                  {" "}
                  {when(order.createdAt)} · {formatPrice(order.totalCents)} ·{" "}
                  {tx(order.paymentStatus ? viewCopy[paymentView(order.paymentStatus)].title : "Sem status")}
                </span>
              </span>
              {order.status === "cancelled" ? (
                <span className="fine">{tx("Cancelado")}</span>
              ) : (
                <button
                  className="btn-ghost"
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => askCancel(order)}
                >
                  {tx(busy === `cancel-${order.id}` ? "Cancelando" : "Cancelar")}
                </button>
              )}
            </li>
          ))}
        </ul>
        {ordersState === "loading" ? <LoadingState /> : null}
        {ordersState === "ready" && orders.length < ordersTotal ? (
          <button className="text-btn" type="button" onClick={() => void loadOrders(ordersPage + 1)}>
            {tx("Mais pedidos")}
          </button>
        ) : null}
      </div>

      <div className="pay-admin-block">
        <h3>{tx("Transação")}</h3>
        <div className="admin-form">
          <label className="field">
            <span>{tx("Id da transação")}</span>
            <input
              value={txnId}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={fieldError.txn ? true : undefined}
              onChange={(event) => setTxnId(event.target.value)}
            />
            {fieldError.txn ? <small className="form-error">{tx(fieldError.txn)}</small> : null}
          </label>
          <button className="btn" type="button" disabled={Boolean(busy)} onClick={onSync}>
            {tx(busy === "sync" ? "Atualizando" : "Atualizar pagamento")}
          </button>
        </div>
        {txn ? (
          <dl className="pay-facts">
            <div>
              <dt>{tx("Situação")}</dt>
              <dd>{tx(statusTitle(txn.status))}</dd>
            </div>
            <div>
              <dt>{tx("Forma de pagamento")}</dt>
              <dd>{tx(methodLabel[txn.method as PaymentMethod] || txn.method)}</dd>
            </div>
            <div>
              <dt>{tx("Valor")}</dt>
              <dd>{formatPrice(txn.amountCents)}</dd>
            </div>
            <div>
              <dt>{tx("Tarifa")}</dt>
              <dd>{txn.feeCents === null ? "—" : formatPrice(txn.feeCents)}</dd>
            </div>
            <div>
              <dt>{tx("Valor líquido")}</dt>
              <dd>{txn.netCents === null ? "—" : formatPrice(txn.netCents)}</dd>
            </div>
            {txn.refundedCents ? (
              <div>
                <dt>{tx("Estornado")}</dt>
                <dd>{formatPrice(txn.refundedCents)}</dd>
              </div>
            ) : null}
            {txn.syncedAt ? (
              <div>
                <dt>{tx("Consultado em")}</dt>
                <dd>{when(txn.syncedAt)}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        {txn && superadmin && txn.status === "paid" ? (
          <div className="admin-form pay-admin-refund">
            <label className="field">
              <span>{tx("Valor do estorno")}</span>
              <input
                value={refundAmount}
                inputMode="decimal"
                autoComplete="off"
                placeholder={tx("Vazio estorna o restante")}
                aria-invalid={fieldError.amount ? true : undefined}
                onChange={(event) => setRefundAmount(event.target.value)}
              />
              {fieldError.amount ? <small className="form-error">{tx(fieldError.amount)}</small> : null}
            </label>
            <label className="field">
              <span>{tx("Motivo")}</span>
              <input
                value={refundReason}
                maxLength={500}
                autoComplete="off"
                aria-invalid={fieldError.reason ? true : undefined}
                onChange={(event) => setRefundReason(event.target.value)}
              />
              {fieldError.reason ? <small className="form-error">{tx(fieldError.reason)}</small> : null}
            </label>
            <button className="btn" type="button" disabled={Boolean(busy)} onClick={askRefund}>
              {tx(busy === "refund" ? "Estornando" : "Estornar")}
            </button>
          </div>
        ) : null}
      </div>

      <div className="pay-admin-block">
        <h3>{tx("Eventos do webhook")}</h3>
        <label className="field">
          <span>{tx("Problema")}</span>
          <select value={outcome} onChange={(event) => setOutcome(event.target.value as WebhookOutcome)}>
            {WEBHOOK_OUTCOMES.map((item) => (
              <option key={item} value={item}>
                {tx(outcomeLabels[item])}
              </option>
            ))}
          </select>
        </label>
        {eventsState === "loading" ? <LoadingState /> : null}
        {eventsState === "error" ? (
          <p className="form-error">
            {tx("Não foi possível carregar os eventos.")}{" "}
            <button className="text-btn" type="button" onClick={() => void loadEvents(outcome)}>
              {tx("Tentar de novo")}
            </button>
          </p>
        ) : null}
        {eventsState === "ready" && !events.length ? <p className="fine">{tx("Nenhum evento.")}</p> : null}
        {eventsState === "ready" && events.length ? (
          <ul className="pay-admin-list">
            {events.map((event) => (
              <li key={event.id}>
                <span>
                  <strong>{event.eventType || "—"}</strong>
                  <span className="fine">
                    {" "}
                    {when(event.receivedAt)} · {tx("{count} tentativas", { count: event.attempts })}
                  </span>
                </span>
                {REPROCESSABLE.has(event.outcome) ? (
                  <button className="btn-ghost" type="button" disabled={Boolean(busy)} onClick={() => onReprocess(event)}>
                    {tx(busy === `event-${event.id}` ? "Reprocessando" : "Reprocessar")}
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {confirm ? (
        <DlDialog
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.label}
          dismissLabel="Voltar"
          onConfirm={() => {
            const next = confirm;
            setConfirm(null);
            void next.run();
          }}
          onDismiss={() => setConfirm(null)}
        />
      ) : null}
      {message ? (
        <DlDialog
          title={message.title}
          message={message.text}
          onConfirm={() => setMessage(null)}
          onDismiss={() => setMessage(null)}
        />
      ) : null}
    </section>
  );
}
