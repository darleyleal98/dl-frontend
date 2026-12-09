"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { fetchMe } from "@/features/account/api";
import { hasSession, SESSION_CLEARED_EVENT } from "@/features/account/session";
import { clearSession } from "@/shared/api/storage";

function isAuthRoute(pathname: string | null): boolean {
  return pathname === "/account" || Boolean(pathname?.startsWith("/account/"));
}

export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const publicRoute = isAuthRoute(pathname);

  useEffect(() => {
    let cancelled = false;

    async function gate() {
      if (!hasSession()) {
        if (!publicRoute) router.replace("/account");
        if (!cancelled) {
          setAllowed(publicRoute);
          setReady(true);
        }
        return;
      }

      try {
        await fetchMe();
        if (cancelled) return;
        setAllowed(true);
        setReady(true);
      } catch {
        clearSession();
        if (cancelled) return;
        if (!publicRoute) router.replace("/account");
        setAllowed(publicRoute);
        setReady(true);
      }
    }

    setReady(false);
    void gate();

    function onCleared() {
      if (!isAuthRoute(pathname)) router.replace("/account");
    }

    window.addEventListener(SESSION_CLEARED_EVENT, onCleared);
    return () => {
      cancelled = true;
      window.removeEventListener(SESSION_CLEARED_EVENT, onCleared);
    };
  }, [pathname, publicRoute, router]);

  if (!ready || !allowed) {
    return <p className="loading-state wrap page">Carregando</p>;
  }

  return children;
}
