"use client";

import { useActionState, useEffect, useState, type ChangeEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { saveAccount } from "@/features/account/actions";
import { logoutRemote } from "@/features/account/api";
import { entries, entryLabel } from "@/features/account/entries";
import { friendlyAccountError } from "@/features/account/errors";
import { loginWithGoogle, logoutFirebase } from "@/features/account/google";
import { openCookieNotice, readCookieChoice } from "@/features/shell/cookies";
import { DlDialog } from "@/features/shell/components/DlDialog";
import { IconEye, IconGoogle } from "@/features/shell/components/Icons";
import { clearSession, readAccount, type StoredAccount } from "@/shared/api/storage";
import { isFirebaseWebConfigured } from "@/shared/firebase/client";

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
          minLength={6}
          maxLength={20}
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

export function AccountView() {
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<StoredAccount | null>(null);
  const [mode, setMode] = useState("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [googlePending, setGooglePending] = useState(false);
  const [dialog, setDialog] = useState<{ title: string; message: string } | null>(null);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [state, action, pending] = useActionState(saveAccount, null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const googleEnabled = isFirebaseWebConfigured();

  useEffect(() => {
    setAccount(readAccount());
    const token = searchParams.get("token")?.trim() || "";
    if (token) {
      setResetToken(token);
      setMode("redefinir");
    }
    setReady(true);
  }, [searchParams]);

  useEffect(() => {
    if (!state?.ok) return;

    if ("forgot" in state && state.forgot) {
      setDialog({
        title: "Recuperação de senha",
        message: "Enviamos um e-mail para redefinir a senha.",
      });
      setMode("entrar");
      return;
    }

    if ("reset" in state && state.reset) {
      setDialog({
        title: "Senha atualizada",
        message: "Faça login com a nova senha.",
      });
      setMode("entrar");
      setSenha("");
      setResetToken("");
      router.replace("/account");
      return;
    }

    if ("account" in state && state.account) {
      const first = !account;
      setAccount(state.account);
      if (!readCookieChoice()) openCookieNotice();
      const carta = first && state.intent === "register" ? "registration" : "";
      router.push(carta ? `/?carta=${carta}` : "/");
    }
  }, [state, router, account]);

  useEffect(() => {
    if (state && !state.ok && !pending) {
      setDialog({
        title: "Não foi possível continuar",
        message: state.error,
      });
    }
  }, [state, pending]);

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

  async function leave() {
    setSignOutOpen(false);
    await logoutRemote();
    await logoutFirebase();
    clearSession();
    setAccount(null);
    setMode("entrar");
    setNome("");
    setEmail("");
    setSenha("");
    setResetToken("");
    setDialog(null);
    router.replace("/account");
  }

  function open(next: string) {
    setMode(next);
    setDialog(null);
  }

  async function onGoogle() {
    setDialog(null);
    setGooglePending(true);
    try {
      const next = await loginWithGoogle();
      setAccount(next);
      if (!readCookieChoice()) openCookieNotice();
      router.push("/");
    } catch (error) {
      setDialog({
        title: "Não foi possível continuar",
        message: friendlyAccountError(error),
      });
    } finally {
      setGooglePending(false);
    }
  }

  const alertDialog = dialog ? (
    <DlDialog
      title={dialog.title}
      message={dialog.message}
      confirmLabel="Entendi"
      onConfirm={() => setDialog(null)}
      onDismiss={() => setDialog(null)}
    />
  ) : null;

  const signOutDialog = signOutOpen ? (
    <DlDialog
      title="Sair da conta"
      message="Você tem certeza que deseja sair?"
      confirmLabel="Sair"
      dismissLabel="Cancelar"
      onConfirm={() => void leave()}
      onDismiss={() => setSignOutOpen(false)}
    />
  ) : null;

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
          <button className="btn-ghost" type="button" onClick={() => setSignOutOpen(true)}>
            Sair
          </button>
        </div>
        {signOutDialog}
        {alertDialog}
      </>
    );
  }

  if (mode === "senha") {
    return (
      <div className="login">
        <h1>Esqueceu sua senha?</h1>
        <form className="login-form" action={action}>
          <input type="hidden" name="intent" value="forgot" />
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
          <button className="btn login-submit" type="submit" disabled={pending}>
            {pending ? "Enviando" : "Enviar"}
          </button>
        </form>
        <p className="login-switch">
          <button type="button" onClick={() => open("entrar")}>
            Entrar
          </button>
        </p>
        {alertDialog}
      </div>
    );
  }

  if (mode === "redefinir") {
    return (
      <div className="login">
        <h1>Nova senha</h1>
        <form className="login-form" action={action}>
          <input type="hidden" name="intent" value="reset" />
          <input type="hidden" name="reset_token" value={resetToken} />
          <PasswordField
            name="senha"
            autoComplete="new-password"
            value={senha}
            onChange={(event) => setSenha(event.target.value)}
          />
          <button className="btn login-submit" type="submit" disabled={pending}>
            {pending ? "Salvando" : "Redefinir senha"}
          </button>
        </form>
        <p className="login-switch">
          <button type="button" onClick={() => open("entrar")}>
            Entrar
          </button>
        </p>
        {alertDialog}
      </div>
    );
  }

  if (mode === "criar") {
    return (
      <div className="login">
        <h1>Criar conta</h1>
        <form className="login-form" action={action}>
          <input type="hidden" name="intent" value="register" />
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
          <button className="btn login-submit" type="submit" disabled={pending}>
            {pending ? "Criando" : "Criar conta"}
          </button>
        </form>
        {googleEnabled ? (
          <>
            <p className="login-or">OU</p>
            <div className="login-providers">
              <button
                className="login-entry login-entry-google"
                type="button"
                disabled={googlePending}
                onClick={() => void onGoogle()}
              >
                <IconGoogle />
                <span>{entries[0]?.label || "Continuar com o Google"}</span>
              </button>
            </div>
          </>
        ) : null}
        <p className="login-switch">
          Já tem uma conta?{" "}
          <button type="button" onClick={() => open("entrar")}>
            Entrar
          </button>
        </p>
        {alertDialog}
      </div>
    );
  }

  return (
    <div className="login">
      <h1>Fazer login</h1>
      <form className="login-form" action={action}>
        <input type="hidden" name="intent" value="login" />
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
        <button className="btn login-submit" type="submit" disabled={pending}>
          {pending ? "Entrando" : "Entrar"}
        </button>
      </form>
      {googleEnabled ? (
        <>
          <p className="login-or">OU</p>
          <div className="login-providers">
            <button
              className="login-entry login-entry-google"
              type="button"
              disabled={googlePending}
              onClick={() => void onGoogle()}
            >
              <IconGoogle />
              <span>{googlePending ? "Abrindo Google…" : entries[0]?.label || "Continuar com o Google"}</span>
            </button>
          </div>
        </>
      ) : null}
      <p className="login-switch">
        Ainda não tem uma conta?{" "}
        <button type="button" onClick={() => open("criar")}>
          Criar conta
        </button>
      </p>
      {alertDialog}
    </div>
  );
}
