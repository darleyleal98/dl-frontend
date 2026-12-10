"use client";

import { useEffect, useRef, useState } from "react";
import { onCookieNotice, readCookieChoice, saveCookieChoice } from "@/features/shell/cookies";
import { useTx } from "@/features/shell/i18n";

export function CookieNotice() {
  const [show, setShow] = useState(false);
  const [prefs, setPrefs] = useState(false);
  const [medicao, setMedicao] = useState(false);
  const tx = useTx();
  const panel = useRef<HTMLElement>(null);
  // Só leva o foco quando a pessoa pede o aviso de volta pelo rodapé.
  const reopened = useRef(false);

  useEffect(() => {
    const choice = readCookieChoice();
    if (choice) setMedicao(Boolean(choice.medicao));
    return onCookieNotice(({ focus }) => {
      reopened.current = Boolean(focus);
      setPrefs(false);
      setShow(true);
    });
  }, []);

  useEffect(() => {
    if (!show || !reopened.current) return;
    reopened.current = false;
    panel.current?.querySelector("button")?.focus();
  }, [show]);

  if (!show) return null;

  function decide(value: boolean) {
    saveCookieChoice(value);
    setMedicao(value);
    setShow(false);
  }

  return (
    <section className="cookie" role="dialog" aria-label={tx("Cookies")} ref={panel}>
      <div className="wrap cookie-inner">
        <button className="cookie-skip" type="button" onClick={() => decide(false)}>
          {tx("Continuar sem aceitar")}
        </button>
        <p className="cookie-title">{tx("Cookies")}</p>
        {prefs ? (
          <>
            <div className="cookie-pref">
              <label className="check">
                <input type="checkbox" checked disabled />
                <span>{tx("Necessários")}</span>
              </label>
              <p className="cookie-copy">{tx("Sacola, favoritos e o nome na conta. Ficam neste navegador.")}</p>
            </div>
            <div className="cookie-pref">
              <label className="check">
                <input
                  type="checkbox"
                  checked={medicao}
                  onChange={(event) => setMedicao(event.target.checked)}
                />
                <span>{tx("Medição de uso")}</span>
              </label>
              <p className="cookie-copy">{tx("A medição de uso é opcional. A escolha fica neste navegador.")}</p>
            </div>
            <div className="cookie-actions">
              <button className="btn btn-invert" type="button" onClick={() => decide(medicao)}>
                {tx("Guardar escolha")}
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="cookie-copy">
              {tx(
                "Guardamos sacola, favoritos e o nome da conta neste navegador. Não há cookie de publicidade, nem rastreamento de terceiros, nem perfil de navegação.",
              )}
            </p>
            <div className="cookie-actions">
              <button className="btn btn-outline" type="button" onClick={() => setPrefs(true)}>
                {tx("Preferências")}
              </button>
              <button className="btn btn-invert" type="button" onClick={() => decide(true)}>
                {tx("Aceitar")}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
