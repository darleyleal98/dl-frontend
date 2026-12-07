"use server";

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function saveAccount(_state, formData) {
  const nome = String(formData.get("nome") || "").trim();
  const mail = String(formData.get("email") || "").trim();
  if (!nome || !email.test(mail)) {
    return { ok: false, error: "Informe nome e um e-mail válido." };
  }
  return { ok: true, account: { nome, email: mail } };
}
