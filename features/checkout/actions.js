"use server";

import { canBuy, getProductById, isOnDemand } from "@/features/catalog/queries";
import { totals, variantLabel } from "@/shared/format";

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function registerOrder(payload) {
  const form = payload?.form || {};
  const errors = {};
  if (!String(form.nome || "").trim()) errors.nome = "Informe o nome.";
  if (!email.test(String(form.email || ""))) errors.email = "Informe um e-mail válido.";
  if (String(form.telefone || "").replace(/\D/g, "").length < 8) errors.telefone = "Informe o telefone.";
  if (String(form.cep || "").replace(/\D/g, "").length !== 8) errors.cep = "O CEP precisa de 8 números.";
  if (!String(form.endereco || "").trim()) errors.endereco = "Informe o endereço.";
  if (!String(form.cidade || "").trim()) errors.cidade = "Informe a cidade.";
  if (!form.uf) errors.uf = "Informe o estado.";
  if (!form.pagamento) errors.pagamento = "Escolha uma forma ilustrativa.";
  if (form.pagamento === "cartao") {
    if (String(form.cartao || "").replace(/\D/g, "").length < 13) errors.cartao = "Número ilustrativo incompleto.";
    if (!String(form.titular || "").trim()) errors.titular = "Informe o nome impresso.";
    if (!/^\d{2}\/\d{2}$/.test(String(form.validade || ""))) errors.validade = "Use mês e ano, como 08/28.";
    if (String(form.codigo || "").replace(/\D/g, "").length < 3) errors.codigo = "Informe o código.";
  }
  if (!payload?.lines?.length) errors.sacola = "A sacola está vazia.";

  const lines = [];
  for (const line of payload?.lines || []) {
    const product = getProductById(line.productId);
    const variant = product?.variants.find((item) => item.id === line.variantId);
    const qty = Number(line.qty) || 0;
    if (!product || !variant || qty < 1 || !canBuy(variant)) {
      errors.sacola = "Uma peça não está disponível.";
      continue;
    }
    if (!isOnDemand(variant) && qty > variant.stock) {
      errors.sacola = "Quantidade indisponível.";
      continue;
    }
    lines.push({
      name: product.name,
      label: variantLabel(variant),
      qty,
      total: variant.price * qty,
    });
  }

  if (Object.keys(errors).length) return { ok: false, errors };

  const values = totals(lines.map((line) => ({ lineTotal: line.total })));
  return {
    ok: true,
    order: {
      id: `DL-${String(Math.floor(1000 + Math.random() * 9000))}`,
      lines,
      total: values.total,
      cidade: String(form.cidade).trim(),
      uf: form.uf,
      pagamento: form.pagamento,
    },
  };
}
