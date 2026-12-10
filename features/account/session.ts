import { readAccount, readRefreshToken } from "@/shared/api/storage";
import { safeReturnPath } from "@/shared/security";

/** Sessão local: refresh token e conta gravados. O access token só existe em memória. */
export function hasSession(): boolean {
  const account = readAccount();
  return Boolean(readRefreshToken() && (account?.email || account?.provider));
}

/** Favoritos, checkout e painel exigem sessão. A home e a vitrine não. */
export function needsSession(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname === "/favorites" ||
    pathname.startsWith("/favorites/") ||
    pathname === "/checkout" ||
    pathname.startsWith("/checkout/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  );
}

/** Caminho interno para voltar depois do login. Fora da loja, cai na home. */
export function readReturnPath(value: string | null): string {
  return safeReturnPath(value);
}

export function loginPath(next?: string): string {
  const target = readReturnPath(next || null);
  return `/account?next=${encodeURIComponent(target)}`;
}

export const SESSION_CLEARED_EVENT = "dl-session-cleared";
export const ACCOUNT_UPDATED_EVENT = "dl-account-updated";

export function notifySessionCleared(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_CLEARED_EVENT));
}
