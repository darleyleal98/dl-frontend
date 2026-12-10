import type { ApiUser, TokenResponse } from "@/shared/api/types";

const ACCOUNT_KEY = "dl-conta";
const TOKENS_KEY = "dl-tokens";

/** O access token vive só nesta aba. Recarregar a página exige um refresh. */
let accessToken: string | null = null;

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

export function readAccessToken(): string | null {
  return accessToken;
}

export function readRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(TOKENS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as { refresh_token?: unknown; access_token?: unknown };
    const token = typeof data?.refresh_token === "string" ? data.refresh_token : "";
    if (!token || token === "firebase") {
      localStorage.removeItem(TOKENS_KEY);
      return null;
    }
    if ("access_token" in data) localStorage.setItem(TOKENS_KEY, JSON.stringify({ refresh_token: token }));
    return token;
  } catch {
    return null;
  }
}

export function writeTokens(tokens: Pick<TokenResponse, "access_token" | "refresh_token">): void {
  accessToken = tokens.access_token;
  localStorage.setItem(TOKENS_KEY, JSON.stringify({ refresh_token: tokens.refresh_token }));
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

/** Grava a sessão e a conta a partir do `user` devolvido pela API. */
export function persistAuth(payload: TokenResponse, extras?: Partial<StoredAccount>): StoredAccount {
  writeTokens(payload);
  const account = { ...accountFromUser(payload.user), ...extras };
  writeAccount(account);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("dl-account-updated"));
  }
  return account;
}
