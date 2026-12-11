"use client";

import { useEffect, useRef, useState } from "react";
import { useTx } from "@/features/shell/i18n";

export async function copyText(value: string): Promise<boolean> {
  try {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

export function formatExpiry(iso: string): string {
  const date = new Date(iso);
  if (!iso || Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function PixPanel({
  code,
  qrSrc,
  expiresAt = "",
}: {
  code: string;
  /** `data:image/png;base64,…` ou URL `https`. */
  qrSrc: string;
  expiresAt?: string;
}) {
  const tx = useTx();
  const [copy, setCopy] = useState<"idle" | "done" | "manual">("idle");
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const expiry = formatExpiry(expiresAt);

  useEffect(() => {
    if (copy !== "done") return undefined;
    const timer = window.setTimeout(() => setCopy("idle"), 4000);
    return () => window.clearTimeout(timer);
  }, [copy]);

  async function onCopy() {
    if (await copyText(code)) {
      setCopy("done");
      return;
    }
    codeRef.current?.focus();
    codeRef.current?.select();
    setCopy("manual");
  }

  return (
    <div className="pix-panel">
      {qrSrc ? <img className="pix-qr" src={qrSrc} alt={tx("QR Code do Pix")} width={224} height={224} /> : null}
      {expiry ? <p className="pix-expiry">{tx("Válido até {date}", { date: expiry })}</p> : null}
      <ol className="pix-steps">
        <li>{tx("Abra o app do seu banco e escolha Pix.")}</li>
        <li>{tx(qrSrc ? "Leia o QR Code ou cole o código abaixo." : "Cole o código abaixo.")}</li>
      </ol>
      <label className="field">
        <span>{tx("Pix copia e cola")}</span>
        <textarea ref={codeRef} className="pix-code" value={code} readOnly rows={3} spellCheck={false} />
      </label>
      <button className="btn" type="button" onClick={() => void onCopy()}>
        {tx(copy === "done" ? "Código copiado" : "Copiar código")}
      </button>
      <p className="fine" role="status" aria-live="polite">
        {copy === "done" ? tx("Código copiado.") : copy === "manual" ? tx("Código selecionado. Copie pelo menu do aparelho.") : ""}
      </p>
    </div>
  );
}
