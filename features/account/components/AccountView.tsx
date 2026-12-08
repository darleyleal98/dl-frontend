"use client";

import { useActionState, useEffect, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { saveAccount } from "@/features/account/actions";
import { entries, entryLabel } from "@/features/account/entries";
import { openCookieNotice, readCookieChoice } from "@/features/shell/cookies";
import { Letter } from "@/features/content/components/Letter";
import { letters } from "@/features/content/letters";
import { IconApple, IconEye, IconGoogle, IconOutlook } from "@/features/shell/components/Icons";

const KEY = "dl-conta";
const marks = { google: IconGoogle, outlook: IconOutlook, apple: IconApple };

function PasswordField({
  name,
  autoComplete,
  value,
  onChange,
}: {
  name: string;
  autoComplete: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field">
      <span>Senha</span>
      <span className="password-field">
        <input
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder="Digite sua senha"
          value={value}
          onChange={onChange}
        />
        <button
          className="password-toggle"
          type="button"
          aria-pressed={visible}
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          onClick={() => setVisible((open) => !open)}
        >
          <IconEye off={visible} />
        </button>
      </span>
    </label>
  );
}

function Providers({ action }: { action: (payload: FormData) => void }) {
  return (
    <>
      <p className="login-or">OU</p>
      <div className="login-providers">
        {entries.map((entry) => {
          const Mark = marks[entry.id as keyof typeof marks];
          return (
            <form key={entry.id} action={action}>
              <input type="hidden" name="provider" value={entry.id} />
              <button className="login-entry" type="submit">
                <Mark />
                <span>{entry.label}</span>
              </button>
            </form>
          );
        })}
      </div>
    </>
  );
}

export function AccountView() {
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<{
    provider?: string;
    nome?: string;
    email?: string;
  } | null>(null);
  const [mode, setMode] = useState("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [notice, setNotice] = useState(false);
  const [state, action, pending] = useActionState(saveAccount, null);
  const router = useRouter();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data?.email || data?.provider) setAccount(data);
      }
    } catch {
      setAccount(null);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!state?.ok) return;
    const first = !localStorage.getItem(KEY);
    localStorage.setItem(KEY, JSON.stringify(state.account));
    if (!readCookieChoice()) openCookieNotice();
    const carta = first && mode === "criar" ? "registration" : "";
    router.push(carta ? `/?carta=${carta}` : "/");
  }, [state, router, mode]);

  useEffect(() => {
    if (!ready || account) {
      delete document.body.dataset.screen;
      return undefined;
    }
    document.body.dataset.screen = "login";
    return () => {
      delete document.body.dataset.screen;
    };
  }, [ready, account]);

  function leave() {
    localStorage.removeItem(KEY);
    setAccount(null);
    setMode("entrar");
    setNome("");
    setEmail("");
    setSenha("");
    setNotice(false);
  }

  function open(next: string) {
    setMode(next);
    setNotice(false);
  }

  if (!ready) return <p className="loading-state">Carregando</p>;

  if (account) {
    const by = entryLabel(account.provider || "");
    const title = account.nome || account.email || by;
    return (
      <>
        <header className="page-intro">
          <h1>Conta</h1>
        </header>
        <div className="account-panel">
          <p className="account-name">{title}</p>
          {account.nome && account.email ? <p className="fine">{account.email}</p> : null}
          {by && (account.nome || account.email) ? <p className="fine">Entrada pelo {by}.</p> : null}
          <button className="btn-ghost" type="button" onClick={leave}>
            Sair
          </button>
        </div>
      </>
    );
  }

  if (mode === "senha") {
    return (
      <div className="login">
        <h1>Esqueceu sua senha?</h1>
        <form
          className="login-form"
          onSubmit={(event) => {
            event.preventDefault();
            setNotice(true);
          }}
        >
          <label className="field">
            <span>E-mail</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Digite o seu e-mail"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          {notice ? <Letter letter={letters.password} /> : null}
          <button className="btn login-submit" type="submit">
            Enviar
          </button>
        </form>
        <p className="login-switch">
          <button type="button" onClick={() => open("entrar")}>
            Entrar
          </button>
        </p>
      </div>
    );
  }

  if (mode === "criar") {
    return (
      <div className="login">
        <h1>Criar conta</h1>
        <form className="login-form" action={action}>
          <label className="field">
            <span>Nome</span>
            <input name="nome" value={nome} onChange={(event) => setNome(event.target.value)} />
          </label>
          <label className="field">
            <span>E-mail</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder="Digite o seu e-mail"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <PasswordField
            name="senha"
            autoComplete="new-password"
            value={senha}
            onChange={(event) => setSenha(event.target.value)}
          />
          {state && !state.ok && !pending ? <p className="form-error">{state.error}</p> : null}
          <button className="btn login-submit" type="submit" disabled={pending}>
            {pending ? "Criando" : "Criar conta"}
          </button>
        </form>
        <p className="login-switch">
          Já tem uma conta?{" "}
          <button type="button" onClick={() => open("entrar")}>
            Entrar
          </button>
        </p>
      </div>
    );
  }

  return (
    <div className="login">
      <h1>Fazer login</h1>
      <form className="login-form" action={action}>
        <label className="field">
          <span>E-mail</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Digite o seu e-mail"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <PasswordField
          name="senha"
          autoComplete="current-password"
          value={senha}
          onChange={(event) => setSenha(event.target.value)}
        />
        <p className="login-forgot">
          <button type="button" onClick={() => open("senha")}>
            Esqueceu sua senha?
          </button>
        </p>
        {state && !state.ok && !pending ? <p className="form-error">{state.error}</p> : null}
        <button className="btn login-submit" type="submit" disabled={pending}>
          {pending ? "Entrando" : "Entrar"}
        </button>
      </form>
      <Providers action={action} />
      <p className="login-switch">
        Ainda não tem uma conta?{" "}
        <button type="button" onClick={() => open("criar")}>
          Criar conta
        </button>
      </p>
    </div>
  );
}
