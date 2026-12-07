"use client";

import { openCookieNotice } from "@/features/shell/cookies";

export function CookieLink() {
  return (
    <button type="button" onClick={() => openCookieNotice({ focus: true })}>
      Cookies
    </button>
  );
}
