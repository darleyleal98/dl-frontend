const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type MessageResult =
  | { ok: false; error: string }
  | { ok: true; entry: { nome: string; email: string; mensagem: string; em: number } };

export async function registerMessage(_state: unknown, formData: FormData): Promise<MessageResult> {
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
