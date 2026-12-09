"use client";

import { forgotPassword, login, register, resetPassword } from "@/features/account/api";
import { friendlyAccountError } from "@/features/account/errors";
import { persistAuth, type StoredAccount } from "@/shared/api/storage";

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AccountResult =
  | { ok: false; error: string }
  | { ok: true; account: StoredAccount; intent?: "login" | "register" }
  | { ok: true; forgot: true; message: string; reset_token?: string | null }
  | { ok: true; reset: true; message: string };

function mapError(error: unknown): string {
  return friendlyAccountError(error);
}

export async function saveAccount(_state: unknown, formData: FormData): Promise<AccountResult> {
  const intent = String(formData.get("intent") || "login");
  const mail = String(formData.get("email") || "")
    .trim()
    .toLowerCase();
  const senha = String(formData.get("senha") || "");
  const nome = String(formData.get("nome") || "").trim();
  const resetToken = String(formData.get("reset_token") || "").trim();

  if (intent === "forgot") {
    if (!emailRe.test(mail)) return { ok: false, error: "Informe um e-mail válido." };
    try {
      const result = await forgotPassword(mail);
      return {
        ok: true,
        forgot: true,
        message: result.message,
        reset_token: result.reset_token,
      };
    } catch (error) {
      return { ok: false, error: mapError(error) };
    }
  }

  if (intent === "reset") {
    if (!resetToken) return { ok: false, error: "Token de redefinição ausente." };
    if (senha.length < 6 || senha.length > 20) {
      return { ok: false, error: "A senha deve ter entre 6 e 20 caracteres." };
    }
    try {
      const result = await resetPassword(resetToken, senha);
      return { ok: true, reset: true, message: result.message };
    } catch (error) {
      return { ok: false, error: mapError(error) };
    }
  }

  if (!emailRe.test(mail) || !senha) {
    return { ok: false, error: "Informe e-mail e senha." };
  }
  if (senha.length < 6 || senha.length > 20) {
    return { ok: false, error: "A senha deve ter entre 6 e 20 caracteres." };
  }

  try {
    if (intent === "register") {
      const payload = await register(mail, senha, nome || undefined);
      return { ok: true, account: persistAuth(payload), intent: "register" };
    }
    const payload = await login(mail, senha);
    return { ok: true, account: persistAuth(payload), intent: "login" };
  } catch (error) {
    return { ok: false, error: mapError(error) };
  }
}
