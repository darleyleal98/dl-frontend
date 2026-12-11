"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { fetchMe } from "@/features/account/api";
import { hasSession } from "@/features/account/session";
import { CatalogSyncBoard } from "@/features/admin/components/CatalogSyncBoard";
import { LayoutBoard } from "@/features/admin/components/LayoutBoard";
import { PaymentsBoard } from "@/features/admin/components/PaymentsBoard";
import { isAdminRole, isSuperadminRole } from "@/features/admin/access";
import { useTx } from "@/features/shell/i18n";
import { ApiError } from "@/shared/api/client";
import { accountFromUser, readAccount } from "@/shared/api/storage";
import { LoadingState } from "@/features/shell/components/LoadingState";

export function AdminView() {
  const tx = useTx();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [superadmin, setSuperadmin] = useState(false);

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
        const role = accountFromUser(user).role;
        if (!isAdminRole(role)) {
          router.replace("/account");
          return;
        }
        setSuperadmin(isSuperadminRole(role));
        setReady(true);
      } catch (error) {
        if (cancelled) return;
        const rejected = error instanceof ApiError && (error.status === 401 || error.status === 403);
        if (rejected || !isAdminRole(readAccount()?.role)) {
          router.replace("/account");
          return;
        }
        setSuperadmin(isSuperadminRole(readAccount()?.role));
        setReady(true);
      }
    }
    void gate();
    return () => {
      cancelled = true;
    };
  }, [router]);

  if (!ready) return <LoadingState />;

  return (
    <section className="section">
      <header className="section-head">
        <h1>{tx("Administração")}</h1>
      </header>
      <LayoutBoard />
      <CatalogSyncBoard />
      <PaymentsBoard superadmin={superadmin} />
    </section>
  );
}
