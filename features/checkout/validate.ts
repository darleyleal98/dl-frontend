import { STATES, STEP_IDS } from "@/features/checkout/models";
import type { Address, Buyer, Checkout, Delivery, Payment, StepId } from "@/features/checkout/models";
import { onlyDigits } from "@/features/checkout/masks";

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fields: Record<StepId, string[]> = {
  buyer: ["name", "email", "phone", "cpf"],
  address: ["postalCode", "street", "number", "district", "city", "state"],
  delivery: ["methodId"],
  payment: ["method", "cardNumber", "holder", "expiry", "code"],
};

/** CPF com 11 números, sem todos iguais, e os dois dígitos verificadores certos. */
export function isValidCpf(value: string | null | undefined): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  const digit = (size: number) => {
    let sum = 0;
    for (let index = 0; index < size; index += 1) sum += Number(cpf[index]) * (size + 1 - index);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10]);
}

export function validateBuyer(
  buyer: Partial<Buyer> | null | undefined,
  options: { requireCpf?: boolean } = {},
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (options.requireCpf && !isValidCpf(buyer?.cpf)) errors.cpf = "Informe um CPF válido.";
  const name = String(buyer?.name || "").trim();
  if (name.length > 120 || name.split(/\s+/).length < 2) errors.name = "Informe o nome completo.";
  const mail = String(buyer?.email || "").trim();
  if (mail.length > 120 || !email.test(mail)) errors.email = "Informe um e-mail válido.";
  const phone = onlyDigits(buyer?.phone);
  if (phone.length < 10 || phone.length > 11) errors.phone = "Informe o telefone.";
  return errors;
}

export function validateAddress(address: Partial<Address> | null | undefined): Record<string, string> {
  const errors: Record<string, string> = {};
  if (onlyDigits(address?.postalCode).length !== 8) errors.postalCode = "O CEP precisa de 8 números.";
  if (!String(address?.street || "").trim() || String(address?.street).trim().length > 120) errors.street = "Informe a rua.";
  if (!String(address?.number || "").trim() || String(address?.number).trim().length > 20) errors.number = "Informe o número.";
  if (!String(address?.district || "").trim() || String(address?.district).trim().length > 80) errors.district = "Informe o bairro.";
  if (!String(address?.city || "").trim() || String(address?.city).trim().length > 80) errors.city = "Informe a cidade.";
  if (!address?.state || !STATES.includes(address.state)) errors.state = "Informe o estado.";
  return errors;
}

export function validateDelivery(delivery: Partial<Delivery> | null | undefined): Record<string, string> {
  if (!delivery?.methodId) return { methodId: "Escolha a entrega." };
  return {};
}

export function validatePaymentMethod(payment: Partial<Payment> | null | undefined): Record<string, string> {
  const method = payment?.method;
  if (method !== "card" && method !== "pix" && method !== "boleto") {
    return { method: "Escolha a forma de pagamento." };
  }
  return {};
}

export function validatePayment(payment: Partial<Payment> | null | undefined): Record<string, string> {
  const errors: Record<string, string> = {};
  const method = payment?.method;
  if (!method) {
    errors.method = "Escolha a forma de pagamento.";
    return errors;
  }
  if (method !== "card") return errors;
  const card = onlyDigits(payment?.cardNumber);
  if (card.length < 13 || card.length > 19) errors.cardNumber = "Número incompleto.";
  if (!String(payment?.holder || "").trim()) errors.holder = "Informe o nome impresso.";
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(String(payment?.expiry || ""))) {
    errors.expiry = "Use mês e ano, como 08/28.";
  }
  if (onlyDigits(payment?.code).length < 3) errors.code = "Informe o código.";
  return errors;
}

export function validateStep(
  stepId: StepId,
  checkout: Checkout,
  options: { requireCpf?: boolean } = {},
): Record<string, string> {
  if (stepId === "buyer") return validateBuyer(checkout.buyer, options);
  if (stepId === "address") return validateAddress(checkout.address);
  if (stepId === "delivery") return validateDelivery(checkout.delivery);
  if (stepId === "payment") return validatePayment(checkout.payment);
  return {};
}

export function stepIndexFor(field: string) {
  const index = STEP_IDS.findIndex((stepId) => fields[stepId].includes(field));
  return index;
}
