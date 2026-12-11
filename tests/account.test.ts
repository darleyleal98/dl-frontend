import { afterEach, describe, expect, it, vi } from "vitest";
import { saveAccount } from "@/features/account/actions";
import { friendlyAccountError, isMissingAccount, isUnknownLogin, MISSING_ACCOUNT_MESSAGE } from "@/features/account/errors";
import { hasSession, loginPath, needsSession, readReturnPath } from "@/features/account/session";
import { validateRegistration } from "@/features/account/validate";
import { ApiError } from "@/shared/api/client";
import { clearSession, persistAuth, readAccessToken, readAccount, readRefreshToken } from "@/shared/api/storage";
import { setOnline } from "./setup";
import type { TokenResponse } from "@/shared/api/types";

function user(role: string): TokenResponse["user"] {
  return {
    id: "user-1",
    email: "ana@example.com",
    full_name: "Ana Lima",
    phone: null,
    locale: "pt-BR",
    role,
    status: "active",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
  };
}

function tokenResponse(role: string): TokenResponse {
  return {
    access_token: "access-test",
    refresh_token: "refresh-test",
    token_type: "bearer",
    expires_in: 3600,
    user: user(role),
  };
}

afterEach(() => {
  clearSession();
  vi.unstubAllGlobals();
  setOnline(true);
});

describe("conta", () => {
  it("recusa senha curta e e-mail inválido sem chamar a rede", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const form = new FormData();
    form.set("intent", "login");
    form.set("email", "ana@example.com");
    form.set("senha", "123");
    const result = await saveAccount(null, form);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("A senha deve ter entre 6 e 20 caracteres.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("grava a sessão local e esconde a senha", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        expect(body.password).toBe("segredo1");
        return Response.json(tokenResponse("customer"));
      }),
    );
    const form = new FormData();
    form.set("intent", "login");
    form.set("email", "ANA@example.com");
    form.set("senha", "segredo1");
    const result = await saveAccount(null, form);
    expect(result.ok).toBe(true);
    expect(hasSession()).toBe(true);
    expect(readAccount()?.role).toBe("cliente");
    expect(readAccount()?.email).toBe("ana@example.com");
    expect(localStorage.getItem("dl-tokens")).not.toContain("segredo1");
    expect(localStorage.getItem("dl-tokens")).not.toContain("access-test");
    expect(readAccessToken()).toBe("access-test");
    expect(JSON.stringify(readAccount())).not.toContain("segredo1");
  });

  it("trata login recusado e mensagem técnica", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ error: { code: "invalid_credentials", message: "credencial recusada" } }, { status: 401 }),
      ),
    );
    const form = new FormData();
    form.set("intent", "login");
    form.set("email", "ana@example.com");
    form.set("senha", "segredo1");
    const result = await saveAccount(null, form);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.register).toBe(true);
      expect(result.error).toBe(MISSING_ACCOUNT_MESSAGE);
      expect(result.error.toLowerCase()).not.toContain("localhost");
    }
  });

  it("valida e-mail, senha e confirmação ao criar conta", async () => {
    expect(validateRegistration({ email: "", senha: "", confirmar: "" })).toEqual({
      email: "Informe o e-mail.",
      senha: "A senha deve ter entre 6 e 20 caracteres.",
      confirmar: "Confirme a senha.",
    });
    expect(validateRegistration({ email: "ana@exemplo", senha: "segredo1", confirmar: "segredo2" })).toEqual({
      email: "Informe um e-mail válido.",
      confirmar: "As senhas não são iguais.",
    });
    expect(validateRegistration({ email: "ana@example.com", senha: "segredo1", confirmar: "segredo1" })).toEqual({});

    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const form = new FormData();
    form.set("intent", "register");
    form.set("email", "ana@example.com");
    form.set("senha", "segredo1");
    form.set("confirmar", "segredo2");
    const result = await saveAccount(null, form);
    expect(result).toEqual({ ok: false, error: "As senhas não são iguais." });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("não diz sem conexão quando o navegador está online", () => {
    setOnline(true);
    expect(friendlyAccountError(new TypeError("Failed to fetch"))).toBe("Não foi possível entrar. Tente de novo.");
    setOnline(false);
    expect(friendlyAccountError(new TypeError("Failed to fetch"))).toBe("Sem conexão. Verifique a rede.");
    const missing = new ApiError(404, { error: { code: "not_found", message: "not found" } }, "Falha na requisição.");
    expect(isMissingAccount(missing)).toBe(true);
    expect(isUnknownLogin(new ApiError(401, { error: { code: "invalid_credentials", message: "não" } }, "Falha"))).toBe(true);
    expect(friendlyAccountError(new ApiError(500, { error: { code: "api_down", message: "stack http://localhost" } }, "Falha"))).toBe(
      "Não foi possível entrar. Tente de novo.",
    );
  });

  it("guarda a sessão Google com o user da API e limpa no sair", () => {
    persistAuth(tokenResponse("customer"), { provider: "google" });
    expect(readAccount()?.provider).toBe("google");
    expect(readAccount()?.nome).toBe("Ana Lima");
    expect(hasSession()).toBe(true);
    clearSession();
    expect(hasSession()).toBe(false);
    expect(readRefreshToken()).toBeNull();
    expect(readAccessToken()).toBeNull();
  });

  it("só abre login nas rotas fechadas e recusa retorno externo", () => {
    expect(needsSession("/")).toBe(false);
    expect(needsSession("/cart")).toBe(false);
    expect(needsSession("/favorites")).toBe(true);
    expect(needsSession("/checkout")).toBe(true);
    expect(needsSession("/admin/home")).toBe(true);
    expect(readReturnPath("https://evil.example")).toBe("/");
    expect(readReturnPath("//evil.example")).toBe("/");
    expect(loginPath("/checkout")).toBe(`/account?next=${encodeURIComponent("/checkout")}`);
    expect(loginPath("https://evil.example")).toBe(`/account?next=${encodeURIComponent("/")}`);
  });
});
