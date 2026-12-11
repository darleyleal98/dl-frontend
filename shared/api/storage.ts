import type { ApiUser, TokenResponse } from "@/shared/api/types";

const ACCOUNT_KEY = "dl-conta";
const TOKENS_KEY = "dl-tokens";

/** O access token vive só nesta aba. Recarregar a página exige um refresh. */
let accessToken: string | null = null;

/** A sessão do site termina 24 h depois do login. O refresh renova o token, não o prazo. */
export const SESSION_MAX_MS = 24 * 60 * 60 * 1000;

export type StoredAccount = {
  role: string;
  email?: string;
  nome?: string;
  provider?: string;
  id?: string;
};

export function readAccount(): StoredAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as StoredAccount;
    if (data?.email || data?.provider) return data;
  } catch {
    return null;
  }
  return null;
}

export function writeAccount(account: StoredAccount): void {
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
}

export function clearAccount(): void {
  localStorage.removeItem(ACCOUNT_KEY);
}

function readStored(): { token: string; startedAt: number } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(TOKENS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as { refresh_token?: unknown; access_token?: unknown; started_at?: unknown };
    const token = typeof data?.refresh_token === "string" ? data.refresh_token : "";
    if (!token || token === "firebase") {
      localStorage.removeItem(TOKENS_KEY);
      return null;
    }
    const started = typeof data.started_at === "number" && Number.isFinite(data.started_at) ? data.started_at : 0;
    if (!started || "access_token" in data) {
      const startedAt = started || Date.now();
      localStorage.setItem(TOKENS_KEY, JSON.stringify({ refresh_token: token, started_at: startedAt }));
      return { token, startedAt };
    }
    return { token, startedAt: started };
  } catch {
    return null;
  }
}

/** Passadas 24 h do login, a sessão é apagada e a rota fechada volta ao login. */
function expired(stored: { startedAt: number } | null, now = Date.now()): boolean {
  if (!stored || now - stored.startedAt < SESSION_MAX_MS) return false;
  clearSession();
  return true;
}

export function readAccessToken(): string | null {
  if (accessToken && expired(readStored())) return null;
  return accessToken;
}

export function readRefreshToken(): string | null {
  const stored = readStored();
  if (!stored || expired(stored)) return null;
  return stored.token;
}

/** Hora do login, em ms. `null` sem sessão. */
export function readSessionStart(): number | null {
  return readStored()?.startedAt ?? null;
}

export function writeTokens(
  tokens: Pick<TokenResponse, "access_token" | "refresh_token">,
  startedAt: number = Date.now(),
): void {
  accessToken = tokens.access_token;
  localStorage.setItem(TOKENS_KEY, JSON.stringify({ refresh_token: tokens.refresh_token, started_at: startedAt }));
}

export function clearTokens(): void {
  accessToken = null;
  localStorage.removeItem(TOKENS_KEY);
}

export function clearSession(): void {
  clearAccount();
  clearTokens();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("dl-session-cleared"));
  }
}

export function accountFromUser(user: ApiUser): StoredAccount {
  return {
    id: user.id,
    role: user.role === "customer" ? "cliente" : user.role,
    email: user.email,
    nome: user.full_name || undefined,
  };
}

/**
 * Grava a sessão e a conta a partir do `user` devolvido pela API.
 * Login abre um prazo novo; o refresh passa `startedAt` para manter o prazo do login.
 */
export function persistAuth(
  payload: TokenResponse,
  extras?: Partial<StoredAccount>,
  startedAt?: number,
): StoredAccount {
  writeTokens(payload, startedAt);
  const account = { ...accountFromUser(payload.user), ...extras };
  writeAccount(account);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("dl-account-updated"));
  }
  return account;
}
