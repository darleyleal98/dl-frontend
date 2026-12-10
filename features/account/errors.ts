import { ApiError } from "@/shared/api/client";

export const MISSING_ACCOUNT_MESSAGE = "Esta conta não existe. Crie uma nova conta.";

/** Login recusado sem dizer se a senha está errada ou se a conta não existe. */
export function isUnknownLogin(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status !== 401 && error.code !== "unauthorized" && error.code !== "invalid_credentials") return false;
  if (/token|firebase/i.test(`${error.code} ${error.message}`)) return false;
  return true;
}

/** Vale para a resposta de POST /auth/firebase, quando o Google autenticou e a loja não tem a conta. */
export function isMissingAccount(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  const code = error.code.toLowerCase();
  if (code.includes("not_found") || code.includes("nao_encontrado") || code.includes("não_encontrado")) {
    return true;
  }
  if (error.status === 404) return true;
  return /n[aã]o encontr|n[aã]o existe|not found|does not exist|no account|sem conta/i.test(error.message);
}

/** Mensagens amigáveis para a conta — nunca citar API, URL, status ou stack. */
export function friendlyAccountError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "validation_error" && error.details.length) {
      const first = error.details[0];
      if (first.issue && !isTechnicalMessage(first.issue)) return first.issue;
      return "Não foi possível entrar. Tente de novo.";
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

export type GoogleLoginError = {
  message: string;
  /** 409: a conta pode entrar com e-mail e senha. */
  emailOption?: boolean;
};

/** Resposta de POST /auth/firebase. A API já manda a mensagem em português. */
export function googleLoginError(error: unknown): GoogleLoginError {
  if (error instanceof ApiError) {
    const apiMessage = error.message.trim();
    if (error.status === 401) {
      if (/bloquead|encerrad/i.test(apiMessage)) return { message: apiMessage };
      return { message: "Sua entrada expirou. Entre de novo." };
    }
    if (error.status === 403) return { message: apiMessage || "Conta bloqueada ou encerrada." };
    if (error.status === 409) {
      return { message: apiMessage || "Este e-mail já está ligado a outra conta.", emailOption: true };
    }
    if (error.status === 429) return { message: "Muitas tentativas. Aguarde um momento e tente de novo." };
    if (error.status === 503 || error.code === "firebase_unconfigured") {
      return { message: "Entrada indisponível agora. Tente mais tarde." };
    }
    return { message: friendlyAccountError(error) };
  }
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return { message: "Entrada com Google cancelada." };
  }
  if (code === "auth/popup-blocked") return { message: "Libere o pop-up do navegador e tente de novo." };
  return { message: friendlyAccountError(error) };
}

function isTechnicalMessage(message: string): boolean {
  return /api|localhost|127\.0\.0\.1|:\d{2,5}|http|firebase|token|stack|traceback|sql|exception/i.test(
    message,
  );
}
