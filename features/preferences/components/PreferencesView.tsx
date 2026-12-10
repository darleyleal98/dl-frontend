"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { isAdminRole } from "@/features/admin/access";
import { logoutRemote } from "@/features/account/api";
import { ACCOUNT_UPDATED_EVENT, SESSION_CLEARED_EVENT } from "@/features/account/session";
import { logoutFirebase } from "@/features/account/google";
import { DlDialog } from "@/features/shell/components/DlDialog";
import { LanguageToggle } from "@/features/shell/components/LanguageToggle";
import { ThemeToggle } from "@/features/shell/components/ThemeToggle";
import { useTx } from "@/features/shell/i18n";
import { clearSession, readAccount, type StoredAccount } from "@/shared/api/storage";

export function PreferencesView() {
  const tx = useTx();
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<StoredAccount | null>(null);
  const [signOutOpen, setSignOutOpen] = useState(false);

  useEffect(() => {
    function sync() {
      setAccount(readAccount());
      setReady(true);
    }
    sync();
    window.addEventListener(ACCOUNT_UPDATED_EVENT, sync);
    window.addEventListener(SESSION_CLEARED_EVENT, sync);
    return () => {
      window.removeEventListener(ACCOUNT_UPDATED_EVENT, sync);
      window.removeEventListener(SESSION_CLEARED_EVENT, sync);
    };
  }, []);

  async function leave() {
    setSignOutOpen(false);
    await logoutRemote();
    await logoutFirebase();
    clearSession();
    setAccount(null);
  }

  return (
    <>
      <header className="page-intro">
        <h1>{tx("Preferências")}</h1>
      </header>
      <div className="preference-screen">
        <section>
          <h2>{tx("Informações da conta")}</h2>
          {ready && account ? (
            <dl className="preference-rows">
              <div>
                <dt>{tx("Nome")}</dt>
                <dd>{account.nome || "—"}</dd>
              </div>
              <div>
                <dt>{tx("E-mail")}</dt>
                <dd>{account.email || "—"}</dd>
              </div>
            </dl>
          ) : ready ? (
            <p className="fine">{tx("Sem conta neste navegador.")}</p>
          ) : null}
          {ready && account && isAdminRole(account.role) ? (
            <Link className="text-link preference-action" href="/admin">
              {tx("Administração")}
            </Link>
          ) : null}
          {ready && account ? (
            <button className="text-btn preference-action" type="button" onClick={() => setSignOutOpen(true)}>
              {tx("Sair do site")}
            </button>
          ) : null}
        </section>
        <section>
          <h2>{tx("Aparência")}</h2>
          <ThemeToggle />
        </section>
        <section>
          <h2>{tx("Idioma")}</h2>
          <LanguageToggle />
        </section>
      </div>
      {signOutOpen ? (
        <DlDialog
          title={tx("Sair do site")}
          message={tx("Você tem certeza que deseja sair?")}
          confirmLabel={tx("Sair")}
          dismissLabel={tx("Cancelar")}
          onConfirm={() => void leave()}
          onDismiss={() => setSignOutOpen(false)}
        />
      ) : null}
    </>
  );
}
