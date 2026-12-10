import { boundText } from "@/shared/security";

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type MessageResult =
  | { ok: false; error: string }
  | { ok: true; entry: { nome: string; email: string; mensagem: string; em: number } };

export async function registerMessage(_state: unknown, formData: FormData): Promise<MessageResult> {
  const nome = boundText(String(formData.get("nome") || ""), 80);
  const mail = boundText(String(formData.get("email") || ""), 120);
  const mensagem = boundText(String(formData.get("mensagem") || ""), 2000);
  if (!nome || !email.test(mail) || mensagem.length < 4) {
    return { ok: false, error: "Informe nome, e-mail e uma mensagem." };
  }
  return {
    ok: true,
    entry: { nome, email: mail, mensagem, em: Date.now() },
  };
}
