"use client";

import { useTx } from "@/features/shell/i18n";

export default function Error({ reset }: { reset: () => void }) {
  const tx = useTx();
  return (
    <div className="wrap page-intro">
      <h1>{tx("Não foi possível abrir esta página.")}</h1>
      <button className="btn" type="button" onClick={() => reset()}>
        {tx("Tentar de novo")}
      </button>
    </div>
  );
}
