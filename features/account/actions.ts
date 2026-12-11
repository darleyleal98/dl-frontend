"use client";

import { forgotPassword, login, register, resetPassword } from "@/features/account/api";
import { friendlyAccountError, isUnknownLogin, MISSING_ACCOUNT_MESSAGE } from "@/features/account/errors";
import { validateRegistration } from "@/features/account/validate";
import { persistAuth, type StoredAccount } from "@/shared/api/storage";
import { boundText } from "@/shared/security";

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type AccountResult =
  | { ok: false; error: string; register?: boolean }
  | { ok: true; account: StoredAccount; intent?: "login" | "register" }
  | { ok: true; forgot: true }
  | { ok: true; reset: true };

function mapError(error: unknown): string {
  return friendlyAccountError(error);
}

export async function saveAccount(_state: unknown, formData: FormData): Promise<AccountResult> {
  const intent = String(formData.get("intent") || "login");
  const mail = boundText(String(formData.get("email") || ""), 120).toLowerCase();
  const senha = String(formData.get("senha") || "");
  const nome = boundText(String(formData.get("nome") || ""), 80);
  const resetToken = boundText(String(formData.get("reset_token") || ""), 200);

  if (intent === "forgot") {
    if (!emailRe.test(mail)) return { ok: false, error: "Informe um e-mail válido." };
    try {
      await forgotPassword(mail);
      return { ok: true, forgot: true };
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
      await resetPassword(resetToken, senha);
      return { ok: true, reset: true };
    } catch (error) {
      return { ok: false, error: mapError(error) };
    }
  }

  if (intent === "register") {
    const errors = validateRegistration({
      email: mail,
      senha,
      confirmar: String(formData.get("confirmar") || ""),
    });
    const first = errors.email || errors.senha || errors.confirmar;
    if (first) return { ok: false, error: first };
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
    if (intent === "login" && isUnknownLogin(error)) {
      return { ok: false, error: MISSING_ACCOUNT_MESSAGE, register: true };
    }
    return { ok: false, error: mapError(error) };
  }
}
