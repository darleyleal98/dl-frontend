import { ApiError } from "@/shared/api/client";

/** Mensagens amigáveis para a conta — nunca citar API, URL, status ou stack. */
export function friendlyAccountError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "validation_error" && error.details.length) {
      const first = error.details[0];
      if (first.issue) return first.issue;
    }
    switch (error.code) {
      case "unauthorized":
      case "invalid_credentials":
        return "E-mail ou senha incorretos.";
      case "email_in_use":
      case "conflict":
        return "Esse e-mail já está em uso, tente fazer o login.";
      case "firebase_unconfigured":
      case "auth_misconfigured":
        return "Não foi possível entrar. Tente de novo em instantes.";
      case "rate_limited":
        return "Muitas tentativas. Aguarde um momento e tente de novo.";
      default:
        break;
    }
    if (error.status === 401) return "E-mail ou senha incorretos.";
    if (error.status === 409) return "Esse e-mail já está em uso, tente fazer o login.";
    if (error.status >= 500) return "Não foi possível entrar. Tente de novo.";
    if (isTechnicalMessage(error.message)) return "Não foi possível entrar. Tente de novo.";
    return error.message;
  }

  if (error instanceof TypeError || (error instanceof Error && /failed to fetch|networkerror|load failed/i.test(error.message))) {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return "Sem conexão. Verifique a rede.";
    }
    return "Não foi possível entrar. Tente de novo.";
  }

  if (error instanceof Error) {
    const message = error.message;
    if (/cancelad/i.test(message)) return "Entrada com Google cancelada.";
    if (/domínio não autorizado|unauthorized-domain/i.test(message)) {
      return "Não foi possível entrar com o Google. Tente de novo.";
    }
    if (/firebase|NEXT_PUBLIC|configur/i.test(message) || isTechnicalMessage(message)) {
      return "Não foi possível entrar. Tente de novo.";
    }
    return message;
  }

  return "Não foi possível entrar. Tente de novo.";
}

function isTechnicalMessage(message: string): boolean {
  return /api|localhost|127\.0\.0\.1|:\d{2,5}|http|firebase|token|stack|traceback|sql|exception/i.test(
    message,
  );
}
