"use client";

import { openCookieNotice } from "@/features/shell/cookies";

export function CookieButton() {
  return (
    <button className="text-btn" type="button" onClick={openCookieNotice}>
      Cookies
    </button>
  );
}
