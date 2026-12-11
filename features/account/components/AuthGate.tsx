"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { hasSession, loginPath, needsSession, SESSION_CLEARED_EVENT } from "@/features/account/session";
import { clearDraft } from "@/features/checkout/draft";
import { restoreSession } from "@/shared/api/client";
import { LoadingState } from "@/features/shell/components/LoadingState";

function here(): string {
  return `${window.location.pathname}${window.location.search}`;
}

export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const gated = needsSession(pathname);
  const [open, setOpen] = useState(!gated);

  useEffect(() => {
    let cancelled = false;

    if (!hasSession()) {
      if (needsSession(pathname)) router.replace(loginPath(here()));
      setOpen(!needsSession(pathname));
    } else {
      setOpen(true);
      // Recupera o access token com o refresh token. A conta vem do `user` da resposta.
      void restoreSession().then(() => {
        if (cancelled) return;
        if (needsSession(pathname) && !hasSession()) router.replace(loginPath(here()));
      });
    }

    function onCleared() {
      clearDraft();
      if (!needsSession(pathname)) return;
      setOpen(false);
      router.replace(loginPath(here()));
    }

    window.addEventListener(SESSION_CLEARED_EVENT, onCleared);
    return () => {
      cancelled = true;
      window.removeEventListener(SESSION_CLEARED_EVENT, onCleared);
    };
  }, [pathname, router]);

  if (gated && !open) {
    return <LoadingState className="wrap page" />;
  }

  return children;
}
