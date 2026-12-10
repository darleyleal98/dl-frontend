"use client";

import { useLayoutEffect, useState } from "react";
import { IconMoon, IconSun } from "@/features/shell/components/Icons";
import { useTx } from "@/features/shell/i18n";
import { applyTheme, readTheme, THEME_EVENT, writeTheme, type Theme } from "@/features/shell/theme";

export function ThemeToggle() {
  const tx = useTx();
  const [theme, setTheme] = useState<Theme>("light");

  useLayoutEffect(() => {
    function sync() {
      const current = readTheme();
      setTheme(current);
      applyTheme(current);
    }
    sync();
    window.addEventListener(THEME_EVENT, sync);
    return () => window.removeEventListener(THEME_EVENT, sync);
  }, []);

  return (
    <div className="theme-switch" role="group" aria-label={tx("Aparência")}>
      <button type="button" aria-pressed={theme === "light"} onClick={() => writeTheme("light")}>
        <IconSun />
        <span>{tx("Claro")}</span>
      </button>
      <button type="button" aria-pressed={theme === "dark"} onClick={() => writeTheme("dark")}>
        <IconMoon />
        <span>{tx("Escuro")}</span>
      </button>
    </div>
  );
}
