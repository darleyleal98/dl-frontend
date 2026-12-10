"use client";

import { LanguageToggle } from "@/features/shell/components/LanguageToggle";
import { useTx } from "@/features/shell/i18n";

export function LanguageView() {
  const tx = useTx();
  return (
    <>
      <header className="page-intro">
        <h1>{tx("Idioma")}</h1>
      </header>
      <div className="account-panel">
        <LanguageToggle />
      </div>
    </>
  );
}
