"use client";

import { useTx } from "@/features/shell/i18n";

export function LoadingState({ label = "Só um instante", className = "" }: { label?: string; className?: string }) {
  const tx = useTx();
  return (
    <div className={`loading-state ${className}`.trim()} role="status" aria-live="polite">
      <svg className="loading-ring" viewBox="0 0 40 40" aria-hidden="true">
        <circle className="loading-ring-track" cx="20" cy="20" r="17" />
        <circle className="loading-ring-arc" cx="20" cy="20" r="17" />
      </svg>
      <p>
        {tx(label)}
        <span className="loading-dots" aria-hidden="true">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </p>
    </div>
  );
}
