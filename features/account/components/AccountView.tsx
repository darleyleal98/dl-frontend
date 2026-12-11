"use client";

import { useActionState, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { isAdminRole } from "@/features/admin/access";
import { saveAccount } from "@/features/account/actions";
import { logoutRemote } from "@/features/account/api";
import { entries } from "@/features/account/entries";
import { googleLoginError } from "@/features/account/errors";
import { validateRegistration, type RegistrationErrors } from "@/features/account/validate";
import { ACCOUNT_UPDATED_EVENT, loginPath, readReturnPath, SESSION_CLEARED_EVENT } from "@/features/account/session";
import { loginWithGoogle, logoutFirebase } from "@/features/account/google";
import { openCookieNotice, readCookieChoice } from "@/features/shell/cookies";
import { DlDialog } from "@/features/shell/components/DlDialog";
import { IconEye, IconGoogle } from "@/features/shell/components/Icons";
import { clearSession, readAccount, type StoredAccount } from "@/shared/api/storage";
import { useTx } from "@/features/shell/i18n";
import { isFirebaseWebConfigured } from "@/shared/firebase/client";
import { LoadingState } from "@/features/shell/components/LoadingState";

function PasswordField({
  name,
  autoComplete,
  value,
  onChange,
  label = "Senha",
  placeholder = "Digite sua senha",
  error,
}: {
  name: string;
  autoComplete: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  label?: string;
  placeholder?: string;
  error?: string;
}) {
  const tx = useTx();
  const [visible, setVisible] = useState(false);
  const errorId = `${name}-error`;
  return (
    <label className="field">
      <span>{tx(label)}</span>
      <span className="password-field">
        <input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={tx(placeholder)}
          value={value}
          onChange={onChange}
          minLength={6}
          maxLength={20}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        <button
          className="password-toggle"
          type="button"
          aria-pressed={visible}
          aria-label={tx(visible ? "Ocultar senha" : "Mostrar senha")}
          onClick={() => setVisible((open) => !open)}
        >
          <IconEye off={visible} />
        </button>
      </span>
      {error ? (
        <small className="form-error" id={errorId}>
          {tx(error)}
        </small>
      ) : null}
    </label>
  );
}

function destinationAfterAuth(first: boolean, intent: string | undefined, next: string | null): string {
  const target = readReturnPath(next);
  if (first && intent === "register" && target === "/") return "/?carta=registration";
  return target;
}

export function AccountView() {
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<StoredAccount | null>(null);
  const [mode, setMode] = useState("entrar");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [registerErrors, setRegisterErrors] = useState<RegistrationErrors>({});
  const [registerTried, setRegisterTried] = useState(false);
  const [resetToken, setResetToken] = useState("");
  const [googlePending, setGooglePending] = useState(false);
  const [dialog, setDialog] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    register?: boolean;
    emailLogin?: boolean;
  } | null>(null);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [state, action, pending] = useActionState(saveAccount, null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const tx = useTx();
  const googleEnabled = isFirebaseWebConfigured();

  useEffect(() => {
    setAccount(readAccount());
    const token = searchParams.get("token")?.trim() || "";
    if (token) {
      setResetToken(token);
      setMode("redefinir");
    } else if (!searchParams.get("next")) {
      setResetToken("");
      setMode("entrar");
    }
    setReady(true);
  }, [searchParams]);

  useEffect(() => {
    function sync() {
      setAccount(readAccount());
    }
    window.addEventListener(ACCOUNT_UPDATED_EVENT, sync);
    window.addEventListener(SESSION_CLEARED_EVENT, sync);
    return () => {
      window.removeEventListener(ACCOUNT_UPDATED_EVENT, sync);
      window.removeEventListener(SESSION_CLEARED_EVENT, sync);
    };
  }, []);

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
      router.replace(loginPath("/"));
      return;
    }

    if ("account" in state && state.account) {
      const first = !account;
      setAccount(state.account);
      if (!readCookieChoice()) openCookieNotice();
      router.push(destinationAfterAuth(first, state.intent, searchParams.get("next")));
    }
  }, [state, router, account, searchParams]);

  useEffect(() => {
    if (state && !state.ok && !pending) {
      const register = "register" in state && Boolean(state.register);
      setDialog({
        title: register ? "Conta não encontrada" : "Não foi possível continuar",
        message: state.error,
        confirmLabel: register ? "Criar conta" : undefined,
        register,
      });
    }
  }, [state, pending]);

  const showLogin = !account && (mode !== "entrar" || Boolean(searchParams.get("next")) || Boolean(resetToken));

  useEffect(() => {
    if (!ready || !showLogin) {
      delete document.body.dataset.screen;
      return undefined;
    }
    document.body.dataset.screen = "login";
    return () => {
      delete document.body.dataset.screen;
    };
  }, [ready, showLogin]);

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
    router.replace(loginPath("/"));
  }

  function open(next: string) {
    setMode(next);
    setDialog(null);
    setConfirmar("");
    setRegisterErrors({});
    setRegisterTried(false);
    if (next === "criar") {
      setNome("");
      setEmail("");
      setSenha("");
    }
  }

  function checkRegister(next: { email?: string; senha?: string; confirmar?: string }) {
    if (!registerTried) return;
    setRegisterErrors(validateRegistration({ email, senha, confirmar, ...next }));
  }

  function onRegisterSubmit(event: FormEvent<HTMLFormElement>) {
    const errors = validateRegistration({ email, senha, confirmar });
    setRegisterTried(true);
    setRegisterErrors(errors);
    const first = (["email", "senha", "confirmar"] as const).find((field) => errors[field]);
    if (!first) return;
    event.preventDefault();
    document.getElementById(first === "email" ? "register-email" : first)?.focus();
  }

  async function onGoogle() {
    setDialog(null);
    setGooglePending(true);
    try {
      const next = await loginWithGoogle();
      setAccount(next);
      if (!readCookieChoice()) openCookieNotice();
      router.push(destinationAfterAuth(false, "login", searchParams.get("next")));
    } catch (error) {
      const { message, emailOption } = googleLoginError(error);
      setDialog({
        title: "Não foi possível continuar",
        message,
        confirmLabel: emailOption ? "Entrar com e-mail" : undefined,
        emailLogin: emailOption,
      });
    } finally {
      setGooglePending(false);
    }
  }

  const alertDialog = dialog ? (
    <DlDialog
      title={dialog.title}
      message={dialog.message}
      confirmLabel={dialog.confirmLabel}
      onConfirm={() => {
        const { register, emailLogin } = dialog;
        setDialog(null);
        if (register) open("criar");
        else if (emailLogin) open("entrar");
      }}
      onDismiss={() => setDialog(null)}
    />
  ) : null;

  const signOutDialog = signOutOpen ? (
    <DlDialog
      title="Sair do site"
      message="Você tem certeza que deseja sair?"
      confirmLabel="Sair"
      dismissLabel="Cancelar"
      onConfirm={() => void leave()}
      onDismiss={() => setSignOutOpen(false)}
    />
  ) : null;

  if (!ready) return <LoadingState />;

  if (!showLogin) {
    return (
      <>
        <header className="page-intro">
          <h1>{tx("Informações da conta")}</h1>
        </header>
        <div className="account-panel">
          <dl className="account-facts">
            <div>
              <dt>{tx("E-mail")}</dt>
              <dd>{account?.email || "—"}</dd>
            </div>
          </dl>
          {account && isAdminRole(account.role) ? (
            <Link className="btn-ghost" href="/admin">
              {tx("Administração")}
            </Link>
          ) : null}
          {account ? (
            <button className="btn" type="button" onClick={() => setSignOutOpen(true)}>
              {tx("Sair do site")}
            </button>
          ) : null}
        </div>
        {signOutDialog}
        {alertDialog}
      </>
    );
  }

  if (mode === "senha") {
    return (
      <div className="login">
        <h1>{tx("Esqueceu sua senha?")}</h1>
        <form className="login-form" action={action}>
          <input type="hidden" name="intent" value="forgot" />
          <label className="field">
            <span>{tx("E-mail")}</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              placeholder={tx("Digite o seu e-mail")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <button className="btn login-submit" type="submit" disabled={pending}>
            {tx(pending ? "Enviando" : "Enviar")}
          </button>
        </form>
        <p className="login-switch">
          <button type="button" onClick={() => open("entrar")}>
            {tx("Entrar")}
          </button>
        </p>
        {alertDialog}
      </div>
    );
  }

  if (mode === "redefinir") {
    return (
      <div className="login">
        <h1>{tx("Nova senha")}</h1>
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
            {tx(pending ? "Salvando" : "Redefinir senha")}
          </button>
        </form>
        <p className="login-switch">
          <button type="button" onClick={() => open("entrar")}>
            {tx("Entrar")}
          </button>
        </p>
        {alertDialog}
      </div>
    );
  }

  if (mode === "criar") {
    return (
      <div className="login">
        <h1>{tx("Criar conta")}</h1>
        <form className="login-form" action={action} autoComplete="off" noValidate onSubmit={onRegisterSubmit}>
          <input type="hidden" name="intent" value="register" />
          <label className="field">
            <span>{tx("Nome")}</span>
            <input
              name="nome"
              autoComplete="off"
              placeholder={tx("Digite o seu nome")}
              value={nome}
              onChange={(event) => setNome(event.target.value)}
            />
          </label>
          <label className="field">
            <span>{tx("E-mail")}</span>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="off"
              placeholder={tx("Digite o seu e-mail")}
              value={email}
              aria-invalid={registerErrors.email ? true : undefined}
              aria-describedby={registerErrors.email ? "register-email-error" : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                checkRegister({ email: event.target.value });
              }}
            />
            {registerErrors.email ? (
              <small className="form-error" id="register-email-error">
                {tx(registerErrors.email)}
              </small>
            ) : null}
          </label>
          <PasswordField
            name="senha"
            autoComplete="off"
            value={senha}
            error={registerErrors.senha}
            onChange={(event) => {
              setSenha(event.target.value);
              checkRegister({ senha: event.target.value });
            }}
          />
          <PasswordField
            name="confirmar"
            label="Confirmar senha"
            placeholder="Repita a senha"
            autoComplete="off"
            value={confirmar}
            error={registerErrors.confirmar}
            onChange={(event) => {
              setConfirmar(event.target.value);
              checkRegister({ confirmar: event.target.value });
            }}
          />
          <button className="btn login-submit" type="submit" disabled={pending}>
            {tx(pending ? "Criando" : "Criar conta")}
          </button>
        </form>
        {googleEnabled ? (
          <>
            <p className="login-or">{tx("OU")}</p>
            <div className="login-providers">
              <button
                className="login-entry login-entry-google"
                type="button"
                disabled={googlePending}
                onClick={() => void onGoogle()}
              >
                <IconGoogle />
                <span>{tx(entries[0]?.label || "Continuar com o Google")}</span>
              </button>
            </div>
          </>
        ) : null}
        <p className="login-switch">
          {tx("Já tem uma conta?")}{" "}
          <button type="button" onClick={() => open("entrar")}>
            {tx("Entrar")}
          </button>
        </p>
        {alertDialog}
      </div>
    );
  }

  return (
    <div className="login">
      <h1>{tx("Fazer login")}</h1>
      <form className="login-form" action={action}>
        <input type="hidden" name="intent" value="login" />
        <label className="field">
          <span>{tx("E-mail")}</span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            placeholder={tx("Digite o seu e-mail")}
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
            {tx("Esqueceu sua senha?")}
          </button>
        </p>
        <button className="btn login-submit" type="submit" disabled={pending}>
          {tx(pending ? "Entrando" : "Entrar")}
        </button>
      </form>
      {googleEnabled ? (
        <>
          <p className="login-or">{tx("OU")}</p>
          <div className="login-providers">
            <button
              className="login-entry login-entry-google"
              type="button"
              disabled={googlePending}
              onClick={() => void onGoogle()}
            >
              <IconGoogle />
              <span>{tx(googlePending ? "Abrindo Google…" : entries[0]?.label || "Continuar com o Google")}</span>
            </button>
          </div>
        </>
      ) : null}
      <p className="login-switch">
        {tx("Ainda não tem uma conta?")}{" "}
        <button type="button" onClick={() => open("criar")}>
          {tx("Criar conta")}
        </button>
      </p>
      {alertDialog}
    </div>
  );
}
