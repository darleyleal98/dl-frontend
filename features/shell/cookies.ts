export const COOKIE_KEY = "dl-cookies";
const EVENT = "dl-cookies-rever";

export type CookieChoice = { medicao: boolean; em: number };

export function readCookieChoice(): CookieChoice | null {
  try {
    const raw = localStorage.getItem(COOKIE_KEY);
    return raw ? (JSON.parse(raw) as CookieChoice) : null;
  } catch {
    return null;
  }
}

export function saveCookieChoice(medicao: boolean) {
  try {
    localStorage.setItem(COOKIE_KEY, JSON.stringify({ medicao, em: Date.now() }));
  } catch {
    /* navegador sem armazenamento: a escolha vale só nesta visita */
  }
}

export function openCookieNotice({ focus = false }: { focus?: boolean } = {}) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { focus } }));
}

export function onCookieNotice(handler: (detail: { focus?: boolean }) => void) {
  function listen(event: Event) {
    const detail = (event as CustomEvent<{ focus?: boolean }>).detail || {};
    handler(detail);
  }
  window.addEventListener(EVENT, listen);
  return () => window.removeEventListener(EVENT, listen);
}
