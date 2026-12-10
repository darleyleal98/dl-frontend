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
import { onlyDigits } from "@/features/checkout/masks";
import { lookupPostalCode, quoteShipping, serviceRoutes, submitPayment, type ShippingMethod } from "@/features/checkout/services";
import { buildSummary, leadDaysOf } from "@/features/checkout/summary";
import { stepIndexFor, validateStep } from "@/features/checkout/validate";
import { Letter } from "@/features/content/components/Letter";
import { useTx } from "@/features/shell/i18n";
import { letters } from "@/features/content/letters";
import { useStore } from "@/features/shell/providers";
import { formatPrice } from "@/shared/format";

export function CheckoutView() {
  const tx = useTx();
  const { cart, ready, clearCart } = useStore();
  const [checkout, setCheckout] = useState(emptyCheckout);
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
    if (STEP_IDS[step] !== "delivery") return undefined;
    let cancel = false;
    setShipping((current) => ({ ...current, status: "loading", error: "" }));
    quoteShipping({ leadDays })
      .then((options) => {
        if (cancel) return;
        setShipping((current) => ({ ...current, status: "ready", error: "", options }));
        setCheckout((current) => {
          const still = options.some((item) => item.id === current.delivery.methodId);
          if (still) return current;
          return { ...current, delivery: { methodId: "" } };
        });
      })
      .catch(() => {
        if (cancel) return;
        setShipping((current) => ({
          ...current,
          status: "error",
          error: "Não foi possível consultar a entrega.",
          options: [],
        }));
      });
    return () => {
      cancel = true;
    };
  }, [step, leadDays, shipping.token]);

  function patch<K extends keyof typeof checkout>(key: K, value: (typeof checkout)[K]) {
    setCheckout((current) => ({ ...current, [key]: value }));
  }

  function retryPostal() {
    lookedUp.current = "";
    setPostalToken((current) => current + 1);
  }

  async function forward() {
    const stepId = STEP_IDS[step];
    const nextErrors = validateStep(stepId, checkout);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    if (step < STEP_IDS.length - 1) {
      setStep(step + 1);
      setReached((current) => Math.max(current, step + 1));
      setErrors({});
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
    setRecord({ ...result.record, charge });
    setStatus("success");
  }

  if (!ready) return <p className="loading-state">{tx("Carregando")}</p>;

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
        <div className="actions" style={{ justifyContent: "center" }}>
          <Link className="btn" href="/house">
            {tx("Continuar comprando")}
          </Link>
        </div>
      </div>
    );
  }

  const stepId = STEP_IDS[step];
  const busy = status === "loading" || (stepId === "delivery" && shipping.status === "loading");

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
        {stepId === "buyer" ? (
          <BuyerStep buyer={checkout.buyer} errors={errors} onChange={(value) => patch("buyer", value)} />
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
          <button className="btn" type="submit" disabled={busy}>
            {tx(status === "loading" ? "Concluindo" : step === STEP_IDS.length - 1 ? "Concluir" : "Continuar")}
          </button>
        </div>
        </div>
        <OrderSummary summary={summary} />
      </div>
    </form>
  );
}
