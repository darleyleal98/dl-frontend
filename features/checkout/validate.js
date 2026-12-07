import { STATES, STEP_IDS } from "@/features/checkout/models";
import { onlyDigits } from "@/features/checkout/masks";

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const fields = {
  buyer: ["name", "email", "phone"],
  address: ["postalCode", "street", "number", "district", "city", "state"],
  delivery: ["methodId"],
  payment: ["method", "cardNumber", "holder", "expiry", "code"],
};

export function validateBuyer(buyer) {
  const errors = {};
  const name = String(buyer?.name || "").trim();
  if (name.split(/\s+/).length < 2) errors.name = "Informe o nome completo.";
  if (!email.test(String(buyer?.email || "").trim())) errors.email = "Informe um e-mail válido.";
  const phone = onlyDigits(buyer?.phone);
  if (phone.length < 10 || phone.length > 11) errors.phone = "Informe o telefone.";
  return errors;
}

export function validateAddress(address) {
  const errors = {};
  if (onlyDigits(address?.postalCode).length !== 8) errors.postalCode = "O CEP precisa de 8 números.";
  if (!String(address?.street || "").trim()) errors.street = "Informe a rua.";
  if (!String(address?.number || "").trim()) errors.number = "Informe o número.";
  if (!String(address?.district || "").trim()) errors.district = "Informe o bairro.";
  if (!String(address?.city || "").trim()) errors.city = "Informe a cidade.";
  if (!STATES.includes(address?.state)) errors.state = "Informe o estado.";
  return errors;
}

export function validateDelivery(delivery) {
  if (!delivery?.methodId) return { methodId: "Escolha a entrega." };
  return {};
}

export function validatePaymentMethod(payment) {
  if (!["card", "pix", "boleto"].includes(payment?.method)) {
    return { method: "Escolha a forma de pagamento." };
  }
  return {};
}

export function validatePayment(payment) {
  const errors = {};
  const method = payment?.method;
  if (!method) {
    errors.method = "Escolha a forma de pagamento.";
    return errors;
  }
  if (method !== "card") return errors;
  const card = onlyDigits(payment?.cardNumber);
  if (card.length < 13) errors.cardNumber = "Número incompleto.";
  if (!String(payment?.holder || "").trim()) errors.holder = "Informe o nome impresso.";
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(String(payment?.expiry || ""))) {
    errors.expiry = "Use mês e ano, como 08/28.";
  }
  if (onlyDigits(payment?.code).length < 3) errors.code = "Informe o código.";
  return errors;
}

export function validateStep(stepId, checkout) {
  if (stepId === "buyer") return validateBuyer(checkout.buyer);
  if (stepId === "address") return validateAddress(checkout.address);
  if (stepId === "delivery") return validateDelivery(checkout.delivery);
  if (stepId === "payment") return validatePayment(checkout.payment);
  return {};
}

export function stepIndexFor(field) {
  const index = STEP_IDS.findIndex((stepId) => fields[stepId].includes(field));
  return index;
}
