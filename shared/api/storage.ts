import type { ApiUser, TokenResponse } from "@/shared/api/types";

const ACCOUNT_KEY = "dl-conta";
const TOKENS_KEY = "dl-tokens";

export type StoredAccount = {
  role: string;
  email?: string;
  nome?: string;
  provider?: string;
  id?: string;
};

export type StoredTokens = {
  access_token: string;
  refresh_token: string;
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

export function readTokens(): StoredTokens | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(TOKENS_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as StoredTokens;
    if (data?.access_token && data?.refresh_token) return data;
  } catch {
    return null;
  }
  return null;
}

export function writeTokens(
  tokens: Pick<TokenResponse, "access_token" | "refresh_token"> & { provider?: string },
): void {
  localStorage.setItem(
    TOKENS_KEY,
    JSON.stringify({
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token || "firebase",
      provider: tokens.provider,
    }),
  );
}

export function isFirebaseSession(): boolean {
  const tokens = readTokens();
  return tokens?.refresh_token === "firebase";
}

export function clearTokens(): void {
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

export function persistAuth(
  payload: TokenResponse,
  extras?: Partial<StoredAccount>,
): StoredAccount {
  writeTokens({
    access_token: payload.access_token,
    refresh_token: payload.refresh_token,
    provider: extras?.provider,
  });
  const account = { ...accountFromUser(payload.user), ...extras };
  writeAccount(account);
  return account;
}
