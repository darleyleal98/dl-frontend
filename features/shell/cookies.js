export const COOKIE_KEY = "dl-cookies";
const EVENT = "dl-cookies-rever";

export function readCookieChoice() {
  try {
    const raw = localStorage.getItem(COOKIE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveCookieChoice(medicao) {
  try {
    localStorage.setItem(COOKIE_KEY, JSON.stringify({ medicao, em: Date.now() }));
  } catch {
    /* navegador sem armazenamento: a escolha vale só nesta visita */
  }
}

export function openCookieNotice({ focus = false } = {}) {
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { focus } }));
}

export function onCookieNotice(handler) {
  function listen(event) {
    handler(event.detail || {});
  }
  window.addEventListener(EVENT, listen);
  return () => window.removeEventListener(EVENT, listen);
}
