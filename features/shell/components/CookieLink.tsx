"use client";

import { openCookieNotice } from "@/features/shell/cookies";
import { useTx } from "@/features/shell/i18n";

export function CookieLink() {
  const tx = useTx();
  return (
    <button type="button" onClick={() => openCookieNotice({ focus: true })}>
      {tx("Cookies")}
    </button>
  );
}
