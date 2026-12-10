export const LANGUAGE_KEY = "dl-language";
export const LANGUAGE_EVENT = "dl-language-changed";

export type Language = "pt" | "en";

export function readLanguage(): Language {
  if (typeof window === "undefined") return "pt";
  return localStorage.getItem(LANGUAGE_KEY) === "en" ? "en" : "pt";
}

export function applyLanguage(language: Language) {
  document.documentElement.lang = language === "en" ? "en" : "pt-BR";
}

export function writeLanguage(language: Language) {
  localStorage.setItem(LANGUAGE_KEY, language);
  applyLanguage(language);
  window.dispatchEvent(new Event(LANGUAGE_EVENT));
}
