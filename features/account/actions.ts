import { entries } from "@/features/account/entries";

const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type AccountResult =
  | { ok: false; error: string }
  | {
      ok: true;
      account: { role: "cliente"; provider?: string; nome?: string; email?: string };
    };

export async function saveAccount(_state: unknown, formData: FormData): Promise<AccountResult> {
  const provider = String(formData.get("provider") || "");
  const mail = String(formData.get("email") || "").trim();
  const senha = String(formData.get("senha") || "");
  const nome = String(formData.get("nome") || "").trim();
  const known = entries.some((entry) => entry.id === provider);
  if (provider && !known) {
    return { ok: false, error: "Escolha uma entrada." };
  }
  if (known) {
    const account: { role: "cliente"; provider: string; nome?: string; email?: string } = {
      role: "cliente",
      provider,
    };
    if (nome) account.nome = nome;
    if (mail) {
      if (!email.test(mail)) return { ok: false, error: "Informe um e-mail válido." };
      account.email = mail;
    }
    return { ok: true, account };
  }
  if (!email.test(mail) || !senha) {
    return { ok: false, error: "Informe e-mail e senha." };
  }
  const account: { role: "cliente"; nome?: string; email: string } = { email: mail, role: "cliente" };
  if (nome) account.nome = nome;
  return { ok: true, account };
}
