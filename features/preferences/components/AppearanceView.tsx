"use client";

import { ThemeToggle } from "@/features/shell/components/ThemeToggle";
import { useTx } from "@/features/shell/i18n";

export function AppearanceView() {
  const tx = useTx();
  return (
    <>
      <header className="page-intro">
        <h1>{tx("Aparência")}</h1>
      </header>
      <div className="account-panel">
        <ThemeToggle />
      </div>
    </>
  );
}
