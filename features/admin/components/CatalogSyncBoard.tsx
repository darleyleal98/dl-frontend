"use client";

import { useState } from "react";
import { syncCatalog, syncSummary, type SyncProgress } from "@/features/admin/catalogSync";
import { friendlyAdminError } from "@/features/admin/errors";
import { products as brandProducts } from "@/features/catalog/data";
import { DlDialog } from "@/features/shell/components/DlDialog";
import { useTx } from "@/features/shell/i18n";

export function CatalogSyncBoard() {
  const tx = useTx();
  const [progress, setProgress] = useState<SyncProgress | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null);

  async function run() {
    setConfirm(false);
    setProgress({ done: 0, total: brandProducts.length });
    try {
      const report = await syncCatalog(setProgress);
      setMessage({
        title: report.failed.length ? "Catálogo enviado em parte" : "Catálogo enviado",
        text: syncSummary(report),
      });
    } catch (error) {
      setMessage({ title: "Não foi possível enviar", text: friendlyAdminError(error) });
    } finally {
      setProgress(null);
    }
  }

  return (
    <section className="pay-admin" aria-labelledby="catalog-sync-title">
      <h2 id="catalog-sync-title">{tx("Catálogo na API")}</h2>
      <div className="pay-admin-block">
        <p>{tx("Cria na API as peças do site que ainda não existem. O pagamento online só aceita peças que estão lá.")}</p>
        <button className="btn" type="button" disabled={Boolean(progress)} onClick={() => setConfirm(true)}>
          {progress
            ? tx("Enviando {done} de {total}", { done: progress.done, total: progress.total })
            : tx("Enviar catálogo")}
        </button>
      </div>
      {confirm ? (
        <DlDialog
          title={tx("Enviar catálogo")}
          message={tx("As peças novas entram publicadas, com o preço e o estoque do site.")}
          confirmLabel="Enviar"
          dismissLabel="Cancelar"
          onConfirm={() => void run()}
          onDismiss={() => setConfirm(false)}
        />
      ) : null}
      {message ? (
        <DlDialog
          title={tx(message.title)}
          message={message.text}
          onConfirm={() => setMessage(null)}
          onDismiss={() => setMessage(null)}
        />
      ) : null}
    </section>
  );
}
