"use client";

import { useActionState, useEffect, useState } from "react";
import { saveAccount } from "@/features/account/actions";

const KEY = "dl-conta";

export function AccountView() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [state, action, pending] = useActionState(saveAccount, null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      setNome(data.nome || "");
      setEmail(data.email || "");
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, []);

  useEffect(() => {
    if (!state?.ok) return;
    localStorage.setItem(KEY, JSON.stringify(state.account));
    setNome(state.account.nome);
    setEmail(state.account.email);
    setSaved(true);
  }, [state]);

  function clear() {
    localStorage.removeItem(KEY);
    setNome("");
    setEmail("");
    setSaved(false);
  }

  return (
    <div className="prose">
      <p>
        Sem cadastro e sem senha. O nome fica apenas neste navegador, para a interface de conta.
      </p>
      <form className="stack" action={action} style={{ marginTop: "1.5rem" }}>
        <label className="field">
          <span>Nome</span>
          <input name="nome" value={nome} onChange={(event) => setNome(event.target.value)} />
        </label>
        <label className="field">
          <span>E-mail</span>
          <input name="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        {state?.error ? <p className="form-error">{state.error}</p> : null}
        {saved ? <p className="fine">Guardado neste navegador.</p> : null}
        <div className="actions">
          <button className="btn" type="submit" disabled={pending}>
            {pending ? "Guardando" : "Guardar"}
          </button>
          {saved ? (
            <button className="btn-ghost" type="button" onClick={clear}>
              Apagar deste navegador
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
