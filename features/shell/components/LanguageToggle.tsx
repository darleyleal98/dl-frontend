"use client";

import { useLayoutEffect, useState } from "react";
import { useTx } from "@/features/shell/i18n";
import { applyLanguage, LANGUAGE_EVENT, readLanguage, writeLanguage, type Language } from "@/features/shell/language";

export function LanguageToggle() {
  const tx = useTx();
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

  return (
    <div className="language-switch" role="group" aria-label={tx("Idioma")}>
      <button type="button" aria-pressed={language === "pt"} onClick={() => writeLanguage("pt")}>
        Português
      </button>
      <button type="button" aria-pressed={language === "en"} onClick={() => writeLanguage("en")}>
        English
      </button>
    </div>
  );
}
