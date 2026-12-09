"use client";

import { useEffect } from "react";

type DlDialogProps = {
  title: string;
  message: string;
  confirmLabel?: string;
  dismissLabel?: string;
  onConfirm: () => void;
  onDismiss: () => void;
};

export function DlDialog({
  title,
  message,
  confirmLabel = "Entendi",
  dismissLabel,
  onConfirm,
  onDismiss,
}: DlDialogProps) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onDismiss]);

  return (
    <div className="dl-dialog-backdrop" role="presentation" onClick={onDismiss}>
      <div
        className="dl-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dl-dialog-title"
        aria-describedby="dl-dialog-message"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="dl-dialog-title" className="dl-dialog-title">
          {title}
        </h2>
        <p id="dl-dialog-message" className="dl-dialog-message">
          {message}
        </p>
        <div className="dl-dialog-actions">
          {dismissLabel ? (
            <button className="btn-ghost dl-dialog-btn" type="button" onClick={onDismiss}>
              {dismissLabel}
            </button>
          ) : null}
          <button className="btn dl-dialog-btn" type="button" onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
