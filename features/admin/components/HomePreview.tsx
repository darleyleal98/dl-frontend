"use client";

import { useState } from "react";
import type { HomeSection } from "@/features/admin/home";
import { HomeBlocks } from "@/features/home/components/HomeBlocks";
import type { Language } from "@/features/shell/language";
import { useTx } from "@/features/shell/i18n";

export function HomePreview({ sections, onClose }: { sections: HomeSection[]; onClose: () => void }) {
  const tx = useTx();
  const [language, setLanguage] = useState<Language>("pt");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const visible = sections.filter((section) => section.status !== "archived");

  return (
    <div className="home-preview" role="dialog" aria-modal="true" aria-label={tx("Pré-visualização")}>
      <div className="home-preview-bar">
        <div className="home-tabs" role="group" aria-label={tx("Idioma")}>
          <button type="button" className={language === "pt" ? "is-on" : ""} onClick={() => setLanguage("pt")}>
            PT
          </button>
          <button type="button" className={language === "en" ? "is-on" : ""} onClick={() => setLanguage("en")}>
            EN
          </button>
        </div>
        <div className="home-tabs" role="group" aria-label={tx("Tamanho")}>
          <button type="button" className={viewport === "desktop" ? "is-on" : ""} onClick={() => setViewport("desktop")}>
            {tx("Desktop")}
          </button>
          <button type="button" className={viewport === "mobile" ? "is-on" : ""} onClick={() => setViewport("mobile")}>
            {tx("Celular")}
          </button>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          {tx("Fechar")}
        </button>
      </div>
      <div className={`home-preview-frame is-${viewport}`}>
        {visible.length ? (
          <HomeBlocks sections={visible} language={language} preview />
        ) : (
          <p className="preview-note">{tx("Nenhum bloco para mostrar.")}</p>
        )}
      </div>
    </div>
  );
}
