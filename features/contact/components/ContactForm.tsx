"use client";

import { useActionState, useEffect } from "react";
import { registerMessage } from "@/features/contact/actions";
import { useTx } from "@/features/shell/i18n";

export function ContactForm() {
  const tx = useTx();
  const [state, action, pending] = useActionState(registerMessage, null);

  useEffect(() => {
    if (!state?.ok) return;
    const current = JSON.parse(localStorage.getItem("dl-mensagens") || "[]");
    const next = [state.entry, ...current.filter((item: { em: number }) => item.em !== state.entry.em)].slice(0, 20);
    localStorage.setItem("dl-mensagens", JSON.stringify(next));
  }, [state]);

  return (
    <form className="stack" action={action} key={state?.ok && state.entry ? state.entry.em : "nova"}>
      <label className="field">
        <span>{tx("Nome")}</span>
        <input name="nome" />
      </label>
      <label className="field">
        <span>{tx("E-mail")}</span>
        <input name="email" type="email" />
      </label>
      <label className="field">
        <span>{tx("Mensagem")}</span>
        <textarea name="mensagem" />
      </label>
      {state && !state.ok ? <p className="form-error">{tx(state.error)}</p> : null}
      {state?.ok ? <p className="fine">{tx("Mensagem registrada.")}</p> : null}
      <button className="btn" type="submit" disabled={pending}>
        {tx(pending ? "Registrando" : "Registrar")}
      </button>
    </form>
  );
}
