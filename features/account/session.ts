import { readAccount, readTokens } from "@/shared/api/storage";

/** Sessão local: tokens da API e conta gravada no navegador. */
export function hasSession(): boolean {
  const tokens = readTokens();
  const account = readAccount();
  return Boolean(tokens?.access_token && (account?.email || account?.provider));
}

export const SESSION_CLEARED_EVENT = "dl-session-cleared";

export function notifySessionCleared(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(SESSION_CLEARED_EVENT));
}
