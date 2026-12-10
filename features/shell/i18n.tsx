"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { applyLanguage, LANGUAGE_EVENT, readLanguage, type Language } from "@/features/shell/language";
import { english } from "@/features/shell/messages";

const LanguageContext = createContext<Language>("pt");

const reverse = new Map<string, string>();
for (const [source, value] of Object.entries(english)) {
  if (!reverse.has(value)) reverse.set(value, source);
}

export function normalizeCopy(source: string) {
  return source.replace(/\s+/g, " ").trim();
}

export function translate(language: Language, source: string, vars?: Record<string, string | number>) {
  const key = normalizeCopy(source);
  let text = language === "en" ? english[key] ?? key : key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

function toPortuguese(text: string) {
  const key = normalizeCopy(text);
  return reverse.get(key) ?? key;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("pt");

  useLayoutEffect(() => {
    function sync() {
      const current = readLanguage();
      setLanguage(current);
      applyLanguage(current);
    }
    sync();
    window.addEventListener(LANGUAGE_EVENT, sync);
    return () => window.removeEventListener(LANGUAGE_EVENT, sync);
  }, []);

  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function useTx() {
  const language = useLanguage();
  return (source: string, vars?: Record<string, string | number>) => translate(language, source, vars);
}

export function Tx({ children }: { children: string }) {
  const tx = useTx();
  return tx(children);
}

export function Img({ alt = "", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  const tx = useTx();
  return <img {...props} alt={tx(alt)} />;
}

export function TitleSync() {
  const language = useLanguage();
  const pathname = usePathname();

  useEffect(() => {
    const node = document.querySelector("title");
    if (!node) return undefined;
    let applying = false;
    function apply() {
      if (applying) return;
      applying = true;
      const raw = document.title;
      const suffix = " — Darley Leal";
      const hasSuffix = raw.endsWith(suffix);
      const head = hasSuffix ? raw.slice(0, -suffix.length) : raw;
      const nextHead = translate(language, toPortuguese(head));
      const next = hasSuffix ? `${nextHead}${suffix}` : nextHead;
      if (document.title !== next) document.title = next;
      applying = false;
    }
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(node, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [language, pathname]);

  return null;
}
