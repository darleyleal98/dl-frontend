"use server";

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function registerMessage(_state, formData) {
  const nome = String(formData.get("nome") || "").trim();
  const mail = String(formData.get("email") || "").trim();
  const mensagem = String(formData.get("mensagem") || "").trim();
  if (!nome || !email.test(mail) || mensagem.length < 4) {
    return { ok: false, error: "Informe nome, e-mail e uma mensagem." };
  }
  return {
    ok: true,
    entry: { nome, email: mail, mensagem, em: Date.now() },
  };
}
