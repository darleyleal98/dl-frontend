"use client";

import { useState } from "react";

export function ContactForm() {
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  function submit(event) {
    event.preventDefault();
    if (!nome.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || mensagem.trim().length < 4) {
      setError("Informe nome, e-mail e uma mensagem.");
      setSent(false);
      return;
    }
    const entry = { nome: nome.trim(), email: email.trim(), mensagem: mensagem.trim(), em: Date.now() };
    const current = JSON.parse(localStorage.getItem("dl-mensagens") || "[]");
    localStorage.setItem("dl-mensagens", JSON.stringify([entry, ...current].slice(0, 20)));
    setNome("");
    setEmail("");
    setMensagem("");
    setError("");
    setSent(true);
  }

  return (
    <form className="stack" onSubmit={submit}>
      <label className="field">
        <span>Nome</span>
        <input value={nome} onChange={(event) => setNome(event.target.value)} />
      </label>
      <label className="field">
        <span>E-mail</span>
        <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label className="field">
        <span>Mensagem</span>
        <textarea value={mensagem} onChange={(event) => setMensagem(event.target.value)} />
      </label>
      {error ? <p className="form-error">{error}</p> : null}
      {sent ? <p className="fine">Mensagem registrada neste navegador. Não foi enviada.</p> : null}
      <button className="btn" type="submit">
        Registrar
      </button>
    </form>
  );
}
