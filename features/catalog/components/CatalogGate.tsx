"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { loginPath } from "@/features/account/session";
import { loadCatalog } from "@/features/catalog/remote";
import { useCatalog } from "@/features/catalog/useCatalog";
import { useTx } from "@/features/shell/i18n";
import { LoadingState } from "@/features/shell/components/LoadingState";

/** Mostra as peças só com o catálogo da API carregado. Sem sessão, convida a entrar. */
export function CatalogGate({ children, framed = false }: { children: ReactNode; framed?: boolean }) {
  const status = useCatalog().status;
  if (status === "ready") return <>{children}</>;
  if (!framed) return <CatalogNotice />;
  return (
    <div className="wrap page">
      <CatalogNotice />
    </div>
  );
}

function CatalogNotice() {
  const tx = useTx();
  const pathname = usePathname();
  const { status } = useCatalog();

  if (status === "guest") {
    return (
      <div className="catalog-gate">
        <p>{tx("Entre para ver as peças.")}</p>
        <Link className="btn" href={loginPath(pathname || "/")}>
          {tx("Entrar")}
        </Link>
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="catalog-gate">
        <p>{tx("Não foi possível carregar as peças.")}</p>
        <button type="button" className="btn" onClick={() => void loadCatalog(true)}>
          {tx("Tentar de novo")}
        </button>
      </div>
    );
  }
  return <LoadingState label="Separando as peças" />;
}
