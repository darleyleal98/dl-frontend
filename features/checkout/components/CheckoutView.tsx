"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { registerOrder } from "@/features/checkout/actions";
import {
  AddressStep,
  BuyerStep,
  ChargeDetails,
  DeliveryStep,
  PaymentStep,
  Progress,
} from "@/features/checkout/components/CheckoutFields";
import { OrderSummary } from "@/features/checkout/components/OrderSummary";
import { STEP_IDS, emptyCheckout } from "@/features/checkout/models";
import { clearDraft, loadDraft, saveDraft } from "@/features/checkout/draft";
import { onlyDigits } from "@/features/checkout/masks";
import { lookupPostalCode, quoteShipping, serviceRoutes, submitPayment, type ShippingMethod } from "@/features/checkout/services";
import { buildSummary, leadDaysOf } from "@/features/checkout/summary";
import { stepIndexFor, validateStep } from "@/features/checkout/validate";
import { Letter } from "@/features/content/components/Letter";
import { useTx } from "@/features/shell/i18n";
import { letters } from "@/features/content/letters";
import { useStore } from "@/features/shell/providers";
import { DlDialog } from "@/features/shell/components/DlDialog";
import {
  checkServerItems,
  placeOrder,
  quoteServerShipping,
  resolveServerItems,
  toFlowError,
  type ServerItem,
} from "@/features/payments/api";
import { getProductById } from "@/features/catalog/queries";
import type { CartLine } from "@/features/catalog/types";
import { enabledPaymentMethods } from "@/features/payments/config";
import { methodLabel, type PaymentMethod, type PaymentRef } from "@/features/payments/models";
import { paymentPath, readPaymentRef, writePaymentRef } from "@/features/payments/storage";
import { readAccount } from "@/shared/api/storage";
import { formatPrice } from "@/shared/format";
import { useRouter } from "next/navigation";
import { LoadingState } from "@/features/shell/components/LoadingState";

const liveMethods = enabledPaymentMethods();
const live = liveMethods.length > 0;

function draftOwner(): string {
  const account = readAccount();
  return account?.id || account?.email || "";
}

function newKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function CheckoutView() {
  const tx = useTx();
  const router = useRouter();
  const { cart, ready, clearCart, remove } = useStore();
  const serverItems = useRef<ServerItem[] | null>(null);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const placing = useRef(false);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);
  const [openPayment, setOpenPayment] = useState<PaymentRef | null>(null);
  const [checkout, setCheckout] = useState(emptyCheckout);
  const [restored, setRestored] = useState(false);
  const [stock, setStock] = useState<{ status: string; error: string; missing: CartLine[]; token: number }>({
    status: live ? "loading" : "ready",
    error: "",
    missing: [],
    token: 0,
  });
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("idle");
  const [postal, setPostal] = useState({ status: "idle", error: "" });
  const [postalToken, setPostalToken] = useState(0);
  const lookedUp = useRef("");
  const [shipping, setShipping] = useState<{
    status: string;
    error: string;
    options: ShippingMethod[];
    token: number;
  }>({ status: "idle", error: "", options: [], token: 0 });
  const [record, setRecord] = useState<{
    lines: { name: string; label: string; qty: number; total: number }[];
    subtotal: number;
    shipping: number;
    total: number;
    city: string;
    state: string;
    methodLabel: string;
    days: number;
    charge: { method?: string; code?: string; line?: string; url?: string } | null;
  } | null>(null);

  const leadDays = leadDaysOf(cart);
  const method = shipping.options.find((item) => item.id === checkout.delivery.methodId) || null;
  const summary = buildSummary(cart, method);

  useEffect(() => {
    const code = onlyDigits(checkout.address.postalCode);
    if (code.length !== 8) return undefined;
    if (postalToken === 0 && code === lookedUp.current) return undefined;
    let cancel = false;
    setPostal({ status: "loading", error: "" });
    lookupPostalCode(code).then((result) => {
      if (cancel) return;
      lookedUp.current = code;
      if (!result.ok) {
        setPostal({ status: "error", error: result.error });
        return;
      }
      setPostal({ status: "ready", error: "" });
      setCheckout((current) => ({
        ...current,
        address: {
          ...current.address,
          street: result.address.street || current.address.street,
          district: result.address.district || current.address.district,
          city: result.address.city || current.address.city,
          state: result.address.state || current.address.state,
        },
      }));
    });
    return () => {
      cancel = true;
    };
  }, [checkout.address.postalCode, postalToken]);

  useEffect(() => {
    if (live) setOpenPayment(readPaymentRef());
  }, []);

  useEffect(() => {
    let cancel = false;
    loadDraft(draftOwner()).then((draft) => {
      if (cancel) return;
      if (draft) {
        lookedUp.current = onlyDigits(draft.checkout.address.postalCode);
        setCheckout(draft.checkout);
        setReached(draft.reached);
        setStep(draft.step);
      }
      setRestored(true);
    });
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!restored || status === "success" || status === "redirecting") return undefined;
    const timer = window.setTimeout(() => {
      void saveDraft({ checkout, step, reached }, draftOwner());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [checkout, step, reached, restored, status]);

  useEffect(() => {
    serverItems.current = null;
    if (!live || !ready || cart.length === 0) return undefined;
    let cancel = false;
    setStock((current) => ({ ...current, status: "loading", error: "" }));
    checkServerItems(cart)
      .then(({ items, missing }) => {
        if (cancel) return;
        if (!missing.length) serverItems.current = items;
        setStock((current) => ({ ...current, status: "ready", error: "", missing }));
      })
      .catch((error) => {
        if (cancel) return;
        setStock((current) => ({ ...current, status: "error", error: toFlowError(error).message, missing: [] }));
      });
    return () => {
      cancel = true;
    };
  }, [cart, ready, stock.token]);

  useEffect(() => {
    if (STEP_IDS[step] !== "delivery") return undefined;
    let cancel = false;
    setShipping((current) => ({ ...current, status: "loading", error: "" }));
    const quote = live
      ? (serverItems.current ? Promise.resolve(serverItems.current) : resolveServerItems(cart)).then((items) => {
          serverItems.current = items;
          return quoteServerShipping(checkout.address.postalCode, items);
        })
      : quoteShipping({ leadDays });
    quote
      .then((options) => {
        if (cancel) return;
        setShipping((current) => ({ ...current, status: "ready", error: "", options }));
        setCheckout((current) => {
          const still = options.some((item) => item.id === current.delivery.methodId);
          if (still) return current;
          return { ...current, delivery: { methodId: "" } };
        });
      })
      .catch((error) => {
        if (cancel) return;
        setShipping((current) => ({
          ...current,
          status: "error",
          error: live ? toFlowError(error).message : "Não foi possível consultar a entrega.",
          options: [],
        }));
      });
    return () => {
      cancel = true;
    };
  }, [step, leadDays, shipping.token]);

  async function placeLive() {
    if (placing.current) return;
    const method = checkout.payment.method as PaymentMethod;
    if (!liveMethods.includes(method)) {
      setErrors({ method: "Escolha a forma de pagamento." });
      return;
    }
    placing.current = true;
    setStatus("loading");
    try {
      const items = serverItems.current || (await resolveServerItems(cart));
      serverItems.current = items;
      const input = {
        buyer: checkout.buyer,
        address: checkout.address,
        shippingMethodId: checkout.delivery.methodId,
        method,
        items,
      };
      const fingerprint = JSON.stringify(input);
      if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: newKey() };
      const created = await placeOrder(input, attempt.current.key);
      const ref = { orderId: created.order.id, transactionId: created.payment.id };
      writePaymentRef(ref);
      attempt.current = null;
      clearDraft();
      setStatus("redirecting");
      clearCart();
      router.push(paymentPath(ref));
    } catch (error) {
      const flow = toFlowError(error);
      setStatus("error");
      setNotice({
        title: flow.kind === "session" ? "Sessão expirada" : "Não foi possível concluir",
        message: flow.message,
      });
      if (flow.field) {
        setErrors({ [flow.field]: flow.message });
        const index = stepIndexFor(flow.field);
        if (index >= 0) setStep(index);
      }
    } finally {
      placing.current = false;
    }
  }

  function patch<K extends keyof typeof checkout>(key: K, value: (typeof checkout)[K]) {
    setCheckout((current) => ({ ...current, [key]: value }));
  }

  function retryPostal() {
    lookedUp.current = "";
    setPostalToken((current) => current + 1);
  }

  async function forward() {
    const stepId = STEP_IDS[step];
    if (stock.status === "error") {
      setStock((current) => ({ ...current, token: current.token + 1 }));
      return;
    }
    if (stock.missing.length) return;
    if (stepId === "delivery" && shipping.status === "error") {
      setErrors({});
      setShipping((current) => ({ ...current, token: current.token + 1 }));
      return;
    }
    const nextErrors = validateStep(stepId, checkout, { requireCpf: live });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (step < STEP_IDS.length - 1) {
      setStep(step + 1);
      setReached((current) => Math.max(current, step + 1));
      setErrors({});
      return;
    }
    if (live) {
      await placeLive();
      return;
    }
    setStatus("loading");
    const result = await registerOrder({
      buyer: checkout.buyer,
      address: checkout.address,
      delivery: checkout.delivery,
      payment: { method: checkout.payment.method },
      lines: cart.map((line) => ({
        productId: line.productId,
        variantId: line.variantId,
        qty: line.qty,
      })),
    });
    if (!result.ok) {
      setStatus("error");
      setErrors(result.errors);
      const index = stepIndexFor(Object.keys(result.errors)[0] || "");
      if (index >= 0) setStep(index);
      return;
    }
    let charge: { method?: string; code: string; line: string; url: string } | null = null;
    if (serviceRoutes.payment) {
      try {
        charge = await submitPayment(checkout.payment);
      } catch {
        setStatus("error");
        setErrors({ method: "Não foi possível concluir o pagamento." });
        return;
      }
    }
    clearCart();
    clearDraft();
    setRecord({ ...result.record, charge });
    setStatus("success");
  }

  if (!ready || !restored) return <LoadingState />;

  if (status === "redirecting") {
    return (
      <p className="loading-state" role="status">
        {tx("Abrindo o pagamento")}
      </p>
    );
  }

  const noticeDialog = notice ? (
    <DlDialog title={notice.title} message={notice.message} onConfirm={() => setNotice(null)} onDismiss={() => setNotice(null)} />
  ) : null;

  const openPaymentLink = openPayment ? (
    <p className="pay-open">
      {tx("Há um pagamento em aberto.")}{" "}
      <Link className="text-link" href={paymentPath(openPayment)}>
        {tx("Ver pagamento")}
      </Link>
    </p>
  ) : null;

  if (status === "success" && record) {
    return (
      <div className="checkout-done">
        <ChargeDetails charge={record.charge} />
        <Letter letter={letters.order}>
          <p>
            {tx("{method}, {days} dias. Entrega em {city}, {state}.", {
              method: tx(record.methodLabel),
              days: record.days,
              city: record.city,
              state: record.state,
            })}
          </p>
          {record.lines.map((line) => (
            <p key={`${line.name}-${line.label}`}>
              {line.qty} × {tx(line.name)}
              {line.label
                ? `, ${line.label
                    .split(", ")
                    .map((part) => tx(part))
                    .join(", ")}`
                : ""}{" "}
              — {formatPrice(line.total)}
            </p>
          ))}
          <p>
            {tx("Subtotal {subtotal}. Frete {shipping}. Total {total}.", {
              subtotal: formatPrice(record.subtotal),
              shipping: formatPrice(record.shipping),
              total: formatPrice(record.total),
            })}
          </p>
        </Letter>
        <Letter letter={letters.delivery} />
        <Letter letter={letters.thanks} />
        <p className="editorial">
          <Link className="btn" href="/">
            {tx("Voltar ao início")}
          </Link>
        </p>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="page-intro">
        <h2>{tx("Nada para fechar")}</h2>
        <p className="lede">{tx("A sacola está vazia.")}</p>
        {openPaymentLink}
        <div className="actions" style={{ justifyContent: "center" }}>
          <Link className="btn" href="/house">
            {tx("Continuar comprando")}
          </Link>
        </div>
      </div>
    );
  }

  const stepId = STEP_IDS[step];
  const busy =
    status === "loading" || stock.status === "loading" || (stepId === "delivery" && shipping.status === "loading");
  const blocked = stock.missing.length > 0;

  const stockNotice = blocked ? (
    <div className="checkout-alert" role="alert">
      <h2>{tx(stock.missing.length === 1 ? "Uma peça sem pagamento online" : "Peças sem pagamento online")}</h2>
      <p>{tx("Tire da sacola para continuar.")}</p>
      <ul>
        {stock.missing.map((line) => {
          const product = getProductById(line.productId);
          const variant = product?.variants.find((item) => item.id === line.variantId);
          const label = variant ? Object.values(variant.options).map((part) => tx(String(part))).join(", ") : "";
          return (
            <li key={`${line.productId}-${line.variantId}`}>
              <span>
                {tx(product?.name || "Peça")}
                {label ? ` · ${label}` : ""}
              </span>
              <button className="text-btn" type="button" onClick={() => remove(line.productId, line.variantId)}>
                {tx("Tirar da sacola")}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  ) : stock.status === "error" ? (
    <div className="checkout-alert" role="alert">
      <p>{tx(stock.error)}</p>
      <button
        className="text-btn"
        type="button"
        onClick={() => setStock((current) => ({ ...current, token: current.token + 1 }))}
      >
        {tx("Tentar de novo")}
      </button>
    </div>
  ) : null;

  return (
    <form
      className="checkout"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) forward();
      }}
      noValidate
    >
      <Progress
        step={step}
        reached={reached}
        onStep={(index) => {
          setErrors({});
          setStep(index);
        }}
      />
      <div className="checkout-body">
        <div className="checkout-main">
        {stockNotice}
        {stepId === "buyer" ? (
          <BuyerStep buyer={checkout.buyer} errors={errors} askCpf={live} onChange={(value) => patch("buyer", value)} />
        ) : null}
        {stepId === "address" ? (
          <AddressStep
            address={checkout.address}
            errors={errors}
            postal={postal}
            onChange={(value) => patch("address", value)}
            onRetry={retryPostal}
          />
        ) : null}
        {stepId === "delivery" ? (
          <DeliveryStep
            options={shipping.options}
            status={shipping.status}
            error={errors.methodId || shipping.error}
            methodId={checkout.delivery.methodId}
            leadDays={leadDays}
            onChange={(methodId) => patch("delivery", { methodId })}
            onRetry={() => setShipping((current) => ({ ...current, token: current.token + 1 }))}
          />
        ) : null}
        {stepId === "payment" ? (
          <PaymentStep
            payment={checkout.payment}
            errors={errors}
            charge={record?.charge ?? null}
            onChange={(value) => patch("payment", value)}
            methods={live ? liveMethods.map((id) => [id, methodLabel[id]]) : undefined}
            totalCents={live ? summary.total : undefined}
          />
        ) : null}
        {errors.cart ? <p className="form-error">{tx(errors.cart)}</p> : null}
        <div className="step-nav">
          {step > 0 ? (
            <button
              className="btn-ghost"
              type="button"
              onClick={() => {
                setErrors({});
                setStep(step - 1);
              }}
            >
              {tx("Voltar")}
            </button>
          ) : null}
          <button className="btn" type="submit" disabled={busy || blocked} aria-busy={status === "loading"}>
            {tx(
              status === "loading"
                ? live
                  ? "Preparando o pagamento"
                  : "Concluindo"
                : step === STEP_IDS.length - 1
                  ? "Concluir"
                  : "Continuar",
            )}
          </button>
        </div>
        {openPaymentLink}
        </div>
        <OrderSummary summary={summary} />
      </div>
      {noticeDialog}
    </form>
  );
}
