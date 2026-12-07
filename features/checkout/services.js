import { ILLUSTRATIVE_SHIPPING_CENTS } from "@/shared/format";
import { onlyDigits } from "@/features/checkout/masks";

export const serviceRoutes = {
  postalCode: "https://viacep.com.br/ws/{postalCode}/json/",
  shipping: "",
  payment: "",
};

const standardShipping = {
  id: "standard",
  label: "Padrão",
  days: 5,
  priceCents: ILLUSTRATIVE_SHIPPING_CENTS,
};

export async function lookupPostalCode(postalCode) {
  const code = onlyDigits(postalCode);
  if (code.length !== 8) return { ok: false, error: "O CEP precisa de 8 números." };
  try {
    const response = await fetch(serviceRoutes.postalCode.replace("{postalCode}", code));
    if (!response.ok) return { ok: false, error: "Não foi possível consultar o CEP." };
    const data = await response.json();
    if (!data || data.erro) return { ok: false, error: "CEP não encontrado." };
    return {
      ok: true,
      address: {
        street: data.logradouro || "",
        district: data.bairro || "",
        city: data.localidade || "",
        state: data.uf || "",
      },
    };
  } catch {
    return { ok: false, error: "Não foi possível consultar o CEP." };
  }
}

export async function quoteShipping({ leadDays = 0 } = {}) {
  if (serviceRoutes.shipping) {
    const response = await fetch(serviceRoutes.shipping, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ leadDays }),
    });
    if (!response.ok) throw new Error("Não foi possível consultar a entrega.");
    const data = await response.json();
    if (!Array.isArray(data?.methods) || data.methods.length === 0) {
      throw new Error("Não foi possível consultar a entrega.");
    }
    return data.methods;
  }
  const extra = Number(leadDays) || 0;
  return [{ ...standardShipping, days: standardShipping.days + extra }];
}

export async function submitPayment(payment) {
  if (!serviceRoutes.payment) return null;
  const response = await fetch(serviceRoutes.payment, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      method: payment?.method,
      card:
        payment?.method === "card"
          ? {
              number: onlyDigits(payment.cardNumber),
              holder: payment.holder,
              expiry: payment.expiry,
              code: payment.code,
            }
          : undefined,
    }),
  });
  if (!response.ok) throw new Error("Não foi possível concluir o pagamento.");
  const data = await response.json();
  return {
    method: payment?.method,
    code: data.code || "",
    line: data.line || "",
    url: data.url || "",
  };
}
