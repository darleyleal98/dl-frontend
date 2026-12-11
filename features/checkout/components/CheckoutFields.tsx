import type { InputHTMLAttributes } from "react";
import { STATES, STEP_IDS } from "@/features/checkout/models";
import type { Address, Buyer, Payment } from "@/features/checkout/models";
import { maskCard, maskCode, maskCpf, maskExpiry, maskPhone, maskPostalCode } from "@/features/checkout/masks";
import type { ShippingMethod } from "@/features/checkout/services";
import { useTx } from "@/features/shell/i18n";
import { formatPrice } from "@/shared/format";

type FieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  inputMode?: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  placeholder?: string;
  className?: string;
};

type Charge = { method?: string; code?: string; line?: string; url?: string } | null;

const labels = {
  buyer: "Comprador",
  address: "Endereço",
  delivery: "Entrega",
  payment: "Pagamento",
};

function Field({ id, label, value, onChange, error, inputMode, autoComplete, placeholder, className }: FieldProps) {
  const tx = useTx();
  return (
    <label className={className ? `field ${className}` : "field"}>
      <span>{tx(label)}</span>
      <input
        id={id}
        name={id}
        value={value}
        inputMode={inputMode}
        autoComplete={autoComplete}
        placeholder={placeholder ? tx(placeholder) : undefined}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
      />
      {error ? <small className="form-error">{tx(error)}</small> : null}
    </label>
  );
}

export function Progress({
  step,
  reached,
  onStep,
}: {
  step: number;
  reached: number;
  onStep: (index: number) => void;
}) {
  const tx = useTx();
  return (
    <ol className="steps" aria-label={tx("Etapas")}>
      {STEP_IDS.map((id, index) => {
        const current = index === step;
        return (
          <li key={id}>
            <button
              type="button"
              className={current ? "is-current" : index < step ? "is-done" : undefined}
              aria-current={current ? "step" : undefined}
              disabled={index > reached}
              onClick={() => onStep(index)}
            >
              <span className="step-index">{index + 1}</span>
              {tx(labels[id])}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function BuyerStep({
  buyer,
  errors,
  onChange,
  askCpf = false,
}: {
  buyer: Buyer;
  errors: Record<string, string>;
  onChange: (value: Buyer) => void;
  askCpf?: boolean;
}) {
  const tx = useTx();
  function patch(partial: Partial<Buyer>) {
    onChange({ ...buyer, ...partial });
  }
  return (
    <div className="form-grid">
      <h2 className="checkout-heading span-2">{tx("Dados do comprador")}</h2>
      <Field
        id="name"
        label="Nome completo"
        className="span-2"
        value={buyer.name}
        autoComplete="name"
        error={errors.name}
        onChange={(value) => patch({ name: value })}
      />
      <Field
        id="email"
        label="E-mail"
        value={buyer.email}
        inputMode="email"
        autoComplete="email"
        error={errors.email}
        onChange={(value) => patch({ email: value })}
      />
      <Field
        id="phone"
        label="Telefone"
        value={buyer.phone}
        inputMode="tel"
        autoComplete="tel"
        placeholder="(11) 90000-0000"
        error={errors.phone}
        onChange={(value) => patch({ phone: maskPhone(value) })}
      />
      {askCpf ? (
        <Field
          id="cpf"
          label="CPF"
          value={buyer.cpf || ""}
          inputMode="numeric"
          autoComplete="off"
          placeholder="000.000.000-00"
          error={errors.cpf}
          onChange={(value) => patch({ cpf: maskCpf(value) })}
        />
      ) : null}
    </div>
  );
}

export function AddressStep({
  address,
  errors,
  postal,
  onChange,
  onRetry,
}: {
  address: Address;
  errors: Record<string, string>;
  postal: { status: string; error: string };
  onChange: (value: Address) => void;
  onRetry: () => void;
}) {
  const tx = useTx();
  function patch(partial: Partial<Address>) {
    onChange({ ...address, ...partial });
  }
  return (
    <div className="form-grid">
      <Field
        id="postalCode"
        label="CEP"
        value={address.postalCode}
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="00000-000"
        error={errors.postalCode || postal.error}
        onChange={(value) => patch({ postalCode: maskPostalCode(value) })}
      />
      {postal.status === "loading" ? <p className="field-status span-2">{tx("Consultando o CEP.")}</p> : null}
      {postal.status === "error" ? (
        <p className="span-2">
          <button className="text-btn" type="button" onClick={onRetry}>
            {tx("Tentar de novo")}
          </button>
        </p>
      ) : null}
      <Field
        id="street"
        label="Rua"
        className="span-2"
        value={address.street}
        autoComplete="address-line1"
        error={errors.street}
        onChange={(value) => patch({ street: value })}
      />
      <Field
        id="number"
        label="Número"
        value={address.number}
        error={errors.number}
        onChange={(value) => patch({ number: value })}
      />
      <Field
        id="complement"
        label="Complemento"
        value={address.complement}
        autoComplete="address-line2"
        error={errors.complement}
        onChange={(value) => patch({ complement: value })}
      />
      <Field
        id="district"
        label="Bairro"
        value={address.district}
        error={errors.district}
        onChange={(value) => patch({ district: value })}
      />
      <Field
        id="city"
        label="Cidade"
        value={address.city}
        autoComplete="address-level2"
        error={errors.city}
        onChange={(value) => patch({ city: value })}
      />
      <label className="field">
        <span>{tx("Estado")}</span>
        <select
          id="state"
          name="state"
          value={address.state}
          autoComplete="address-level1"
          aria-invalid={errors.state ? true : undefined}
          onChange={(event) => patch({ state: event.target.value })}
        >
          <option value="">{tx("Selecionar")}</option>
          {STATES.map((uf) => (
            <option key={uf} value={uf}>
              {uf}
            </option>
          ))}
        </select>
        {errors.state ? <small className="form-error">{tx(errors.state)}</small> : null}
      </label>
    </div>
  );
}

export function DeliveryStep({
  options,
  status,
  error,
  methodId,
  leadDays,
  onChange,
  onRetry,
}: {
  options: ShippingMethod[];
  status: string;
  error: string;
  methodId: string;
  leadDays: number;
  onChange: (methodId: string) => void;
  onRetry: () => void;
}) {
  const tx = useTx();
  if (status === "loading") return <p className="field-status">{tx("Consultando a entrega.")}</p>;
  if (status === "error") {
    return (
      <div>
        <p className="form-error">{tx(error)}</p>
        <button className="text-btn" type="button" onClick={onRetry}>
          {tx("Tentar de novo")}
        </button>
      </div>
    );
  }
  return (
    <div>
      {options.map((method) => (
        <label className="pay-option" key={method.id}>
          <input
            type="radio"
            name="methodId"
            value={method.id}
            checked={methodId === method.id}
            onChange={() => onChange(method.id)}
          />
          <span>
            {tx(method.label)}
            <span className="fine">
              {" "}
              — {tx("{days} dias", { days: method.days })} — {formatPrice(method.priceCents)}
            </span>
          </span>
        </label>
      ))}
      {leadDays > 0 ? <p className="fine">{tx("O prazo inclui a feitura sob encomenda.")}</p> : null}
      {error ? <p className="form-error">{tx(error)}</p> : null}
    </div>
  );
}

export function ChargeDetails({ charge }: { charge: Charge }) {
  const tx = useTx();
  if (!charge) return null;
  if (charge.method === "pix" && charge.code) {
    const code = charge.code;
    return (
      <div className="pay-panel">
        <p className="fine">{tx("Pix")}</p>
        <p className="pay-code">{code}</p>
        <button className="text-btn" type="button" onClick={() => navigator.clipboard.writeText(code)}>
          {tx("Copiar")}
        </button>
      </div>
    );
  }
  if (charge.method === "boleto" && (charge.line || charge.url)) {
    return (
      <div className="pay-panel">
        <p className="fine">{tx("Boleto")}</p>
        {charge.line ? <p className="pay-code">{charge.line}</p> : null}
        {charge.url ? (
          <a className="text-btn" href={charge.url}>
            {tx("Abrir boleto")}
          </a>
        ) : null}
      </div>
    );
  }
  return null;
}

const allMethods: [string, string][] = [
  ["card", "Cartão de crédito"],
  ["pix", "Pix"],
  ["boleto", "Boleto"],
];

export function PaymentStep({
  payment,
  errors,
  onChange,
  charge,
  methods = allMethods,
  totalCents,
}: {
  payment: Payment;
  errors: Record<string, string>;
  onChange: (value: Payment) => void;
  charge: Charge;
  /** Com cobrança pela API, só as formas habilitadas no backend. */
  methods?: [string, string][];
  totalCents?: number;
}) {
  const tx = useTx();
  function patch(partial: Partial<Payment>) {
    onChange({ ...payment, ...partial });
  }
  const offersCard = methods.some(([id]) => id === "card");
  return (
    <div>
      {totalCents !== undefined ? (
        <p className="pay-total">
          {tx("Total")} <strong>{formatPrice(totalCents)}</strong>
        </p>
      ) : null}
      {methods.map(([id, label]) => (
        <label className="pay-option" key={id}>
          <input
            type="radio"
            name="method"
            value={id}
            checked={payment.method === id}
            onChange={() => patch({ method: id })}
          />
          <span>{tx(label)}</span>
        </label>
      ))}
      {errors.method ? <p className="form-error">{tx(errors.method)}</p> : null}
      {payment.method === "pix" && totalCents !== undefined ? (
        <p className="fine">{tx("Ao concluir, o código Pix aparece na próxima tela.")}</p>
      ) : null}
      {payment.method === "credit_card" ? (
        <p className="fine">{tx("Ao concluir, você digita o cartão na página de pagamento, fora do site.")}</p>
      ) : null}
      {offersCard && payment.method === "card" ? (
        <div className="form-grid pay-panel">
          <Field
            id="cardNumber"
            label="Número"
            className="span-2"
            value={payment.cardNumber}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0000 0000 0000 0000"
            error={errors.cardNumber}
            onChange={(value) => patch({ cardNumber: maskCard(value) })}
          />
          <Field
            id="holder"
            label="Nome impresso"
            className="span-2"
            value={payment.holder}
            autoComplete="off"
            error={errors.holder}
            onChange={(value) => patch({ holder: value })}
          />
          <Field
            id="expiry"
            label="Validade"
            value={payment.expiry}
            inputMode="numeric"
            autoComplete="off"
            placeholder="08/28"
            error={errors.expiry}
            onChange={(value) => patch({ expiry: maskExpiry(value) })}
          />
          <Field
            id="code"
            label="Código"
            value={payment.code}
            inputMode="numeric"
            autoComplete="off"
            error={errors.code}
            onChange={(value) => patch({ code: maskCode(value) })}
          />
        </div>
      ) : null}
      {payment.method === "pix" || payment.method === "boleto" ? <ChargeDetails charge={charge} /> : null}
    </div>
  );
}
