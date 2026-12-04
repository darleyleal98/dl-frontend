"use client";

import { useEffect, useState } from "react";

const KEY = "dl-conta";

export function AccountView() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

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

  function submit(event) {
    event.preventDefault();
    if (!nome.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Informe nome e um e-mail válido.");
      return;
    }
    localStorage.setItem(KEY, JSON.stringify({ nome: nome.trim(), email: email.trim() }));
    setSaved(true);
    setError("");
  }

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
      <form className="stack" onSubmit={submit} style={{ marginTop: "1.5rem" }}>
        <label className="field">
          <span>Nome</span>
          <input value={nome} onChange={(event) => setNome(event.target.value)} />
        </label>
        <label className="field">
          <span>E-mail</span>
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        {error ? <p className="form-error">{error}</p> : null}
        {saved ? <p className="fine">Guardado neste navegador.</p> : null}
        <div className="actions">
          <button className="btn" type="submit">
            Guardar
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
