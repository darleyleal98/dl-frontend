"use client";

import { useEffect, useRef, useState } from "react";
import { onCookieNotice, readCookieChoice, saveCookieChoice } from "@/features/shell/cookies";

export function CookieNotice() {
  const [show, setShow] = useState(false);
  const [prefs, setPrefs] = useState(false);
  const [medicao, setMedicao] = useState(false);
  const panel = useRef(null);
  // Só leva o foco quando a pessoa pede o aviso de volta pelo rodapé.
  const reopened = useRef(false);

  useEffect(() => {
    const choice = readCookieChoice();
    if (!choice) setShow(true);
    else setMedicao(Boolean(choice.medicao));
    return onCookieNotice(() => {
      reopened.current = true;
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

  function decide(value) {
    saveCookieChoice(value);
    setMedicao(value);
    setShow(false);
  }

  return (
    <section className="cookie" role="dialog" aria-label="Cookies" ref={panel}>
      <div className="wrap cookie-inner">
        <button className="cookie-skip" type="button" onClick={() => decide(false)}>
          Continuar sem aceitar
        </button>
        <p className="cookie-title">Cookies</p>
        {prefs ? (
          <>
            <div className="cookie-pref">
              <label className="check">
                <input type="checkbox" checked disabled />
                <span>Necessários</span>
              </label>
              <p className="cookie-copy">
                Sacola, favoritos e o nome na conta. Sem eles a vitrine não funciona. Ficam neste
                navegador e não vão para servidor.
              </p>
            </div>
            <div className="cookie-pref">
              <label className="check">
                <input
                  type="checkbox"
                  checked={medicao}
                  onChange={(event) => setMedicao(event.target.checked)}
                />
                <span>Medição de uso</span>
              </label>
              <p className="cookie-copy">
                Ainda não há ferramenta de medição nesta loja. A escolha fica guardada para quando
                existir.
              </p>
            </div>
            <div className="cookie-actions">
              <button className="btn btn-invert" type="button" onClick={() => decide(medicao)}>
                Guardar escolha
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="cookie-copy">
              Guardamos sacola, favoritos e o nome da conta neste navegador. Não há cookie de
              publicidade, nem rastreamento de terceiros, nem perfil de navegação.
            </p>
            <div className="cookie-actions">
              <button className="btn btn-outline" type="button" onClick={() => setPrefs(true)}>
                Preferências
              </button>
              <button className="btn btn-invert" type="button" onClick={() => decide(true)}>
                Aceitar
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
