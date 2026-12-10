"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchMe } from "@/features/account/api";
import { hasSession } from "@/features/account/session";
import { LayoutBoard } from "@/features/admin/components/LayoutBoard";
import { isAdminRole } from "@/features/admin/access";
import { useTx } from "@/features/shell/i18n";
import { ApiError } from "@/shared/api/client";
import { accountFromUser, readAccount } from "@/shared/api/storage";

export function AdminView() {
  const tx = useTx();
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function gate() {
      if (!hasSession()) {
        router.replace("/account");
        return;
      }
      try {
        const user = await fetchMe();
        if (cancelled) return;
        if (!isAdminRole(accountFromUser(user).role)) {
          router.replace("/account");
          return;
        }
        setReady(true);
      } catch (error) {
        if (cancelled) return;
        const rejected = error instanceof ApiError && (error.status === 401 || error.status === 403);
        if (rejected || !isAdminRole(readAccount()?.role)) {
          router.replace("/account");
          return;
        }
        setReady(true);
      }
    }
    void gate();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!ready) return <p className="loading-state">{tx("Carregando")}</p>;

  return (
    <section className="section">
      <header className="section-head">
        <h1>{tx("Administração")}</h1>
      </header>
      <LayoutBoard />
    </section>
  );
}
