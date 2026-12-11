import { afterEach, describe, expect, it, vi } from "vitest";
import { logoutRemote, sessionFromFirebase } from "@/features/account/api";
import { googleLoginError } from "@/features/account/errors";
import { hasSession } from "@/features/account/session";
import { ApiError, apiFetch, REQUEST_TIMEOUT_MS, RequestTimeoutError, restoreSession } from "@/shared/api/client";
import { toFlowError } from "@/features/payments/api";
import {
  clearSession,
  persistAuth,
  readAccessToken,
  readAccount,
  readRefreshToken,
  readSessionStart,
  writeTokens,
} from "@/shared/api/storage";

/** Simula recarregar a página: o access token em memória some, o resto fica. */
function setAccessForTest(value: null) {
  const stored = JSON.parse(localStorage.getItem("dl-tokens")!);
  writeTokens({ access_token: value as unknown as string, refresh_token: stored.refresh_token }, stored.started_at);
}
import type { TokenResponse } from "@/shared/api/types";

function tokens(access: string, refresh: string, name = "Ana Lima"): TokenResponse {
  return {
    access_token: access,
    refresh_token: refresh,
    token_type: "bearer",
    expires_in: 3600,
    user: {
      id: "user-1",
      email: "ana@example.com",
      full_name: name,
      phone: null,
      locale: "pt-BR",
      role: "customer",
      status: "active",
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-01T00:00:00Z",
    },
  };
}

/** Simula uma visita nova: só o refresh token e a conta ficaram no navegador. */
function reopen(refresh: string) {
  persistAuth(tokens("a-old", refresh), { provider: "google" });
  const account = localStorage.getItem("dl-conta");
  clearSession();
  localStorage.setItem("dl-conta", account!);
  localStorage.setItem("dl-tokens", JSON.stringify({ refresh_token: refresh }));
}

function body(init?: RequestInit) {
  return init?.body ? JSON.parse(String(init.body)) : null;
}

afterEach(() => {
  clearSession();
  vi.unstubAllGlobals();
});

describe("sessão", () => {
  it("guarda só o refresh token e a hora do login no navegador", () => {
    persistAuth(tokens("a1", "r1"));
    expect(readAccessToken()).toBe("a1");
    const stored = JSON.parse(localStorage.getItem("dl-tokens")!);
    expect(Object.keys(stored).sort()).toEqual(["refresh_token", "started_at"]);
    expect(stored.refresh_token).toBe("r1");
  });

  it("a sessão termina 24 h depois do login, mesmo com refresh", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-11T10:00:00Z"));
      persistAuth(tokens("a1", "r1"), { provider: "google" });
      const login = readSessionStart();
      vi.setSystemTime(new Date("2026-12-11T20:00:00Z"));
      vi.stubGlobal("fetch", vi.fn(async () => Response.json(tokens("a2", "r2"))));
      setAccessForTest(null);
      expect(await restoreSession()).toBe(true);
      expect(readSessionStart()).toBe(login);
      expect(hasSession()).toBe(true);
      vi.setSystemTime(new Date("2026-12-12T10:00:01Z"));
      expect(hasSession()).toBe(false);
      expect(readAccessToken()).toBeNull();
      expect(localStorage.getItem("dl-tokens")).toBeNull();
      expect(localStorage.getItem("dl-conta")).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("sessão gravada antes do prazo ganha a hora atual e não cai", () => {
    localStorage.setItem("dl-tokens", JSON.stringify({ refresh_token: "r9" }));
    expect(readRefreshToken()).toBe("r9");
    expect(typeof JSON.parse(localStorage.getItem("dl-tokens")!).started_at).toBe("number");
  });

  it("descarta access token e marcador antigos gravados no navegador", () => {
    localStorage.setItem("dl-tokens", JSON.stringify({ access_token: "a0", refresh_token: "r0" }));
    expect(readRefreshToken()).toBe("r0");
    expect(localStorage.getItem("dl-tokens")).not.toContain("a0");
    localStorage.setItem("dl-tokens", JSON.stringify({ access_token: "a0", refresh_token: "firebase" }));
    expect(readRefreshToken()).toBeNull();
  });

  it("recupera a sessão ao abrir o site e usa o user da resposta", async () => {
    reopen("r1");
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain("/auth/refresh");
      expect(body(init)).toEqual({ refresh_token: "r1" });
      return Response.json(tokens("a2", "r2", "Ana Souza"));
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(readAccessToken()).toBeNull();
    expect(await restoreSession()).toBe(true);
    expect(readAccessToken()).toBe("a2");
    expect(readRefreshToken()).toBe("r2");
    expect(readAccount()?.nome).toBe("Ana Souza");
    expect(readAccount()?.provider).toBe("google");
    expect(await restoreSession()).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("faz um único refresh quando várias chamadas recebem 401 juntas", async () => {
    persistAuth(tokens("a1", "r1"));
    let refreshes = 0;
    const seen: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.endsWith("/auth/refresh")) {
          refreshes += 1;
          expect(body(init)).toEqual({ refresh_token: "r1" });
          await new Promise((resolve) => setTimeout(resolve, 5));
          return Response.json(tokens("a2", "r2"));
        }
        const auth = new Headers(init?.headers).get("Authorization") || "";
        seen.push(auth);
        if (auth === "Bearer a2") return Response.json({ ok: true });
        return Response.json({ error: { code: "unauthorized", message: "Token expirado." } }, { status: 401 });
      }),
    );
    const results = await Promise.all([apiFetch("/me"), apiFetch("/me"), apiFetch("/me")]);
    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(refreshes).toBe(1);
    expect(seen.filter((value) => value === "Bearer a1")).toHaveLength(3);
    expect(seen.filter((value) => value === "Bearer a2")).toHaveLength(3);
    expect(readRefreshToken()).toBe("r2");
  });

  it("repete a chamada uma vez só", async () => {
    persistAuth(tokens("a1", "r1"));
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.endsWith("/auth/refresh")) return Response.json(tokens("a2", "r2"));
        calls += 1;
        return Response.json({ error: { code: "unauthorized", message: "Token expirado." } }, { status: 401 });
      }),
    );
    await expect(apiFetch("/me")).rejects.toBeInstanceOf(ApiError);
    expect(calls).toBe(2);
  });

  it("apaga os tokens quando a API recusa o refresh", async () => {
    persistAuth(tokens("a1", "r1"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ error: { code: "unauthorized", message: "Sessão encerrada. Entre novamente." } }, { status: 401 }),
      ),
    );
    await expect(apiFetch("/me")).rejects.toMatchObject({ status: 401 });
    expect(readRefreshToken()).toBeNull();
    expect(readAccessToken()).toBeNull();
    expect(hasSession()).toBe(false);
  });

  it("mantém a sessão quando o refresh falha por rede ou serviço fora", async () => {
    reopen("r1");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
    expect(await restoreSession()).toBe(false);
    expect(readRefreshToken()).toBe("r1");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    expect(await restoreSession()).toBe(false);
    expect(hasSession()).toBe(true);
  });

  it("sai com o access token no header e o refresh token no corpo", async () => {
    persistAuth(tokens("a1", "r1"));
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain("/auth/logout");
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer a1");
      expect(body(init)).toEqual({ refresh_token: "r1" });
      return Response.json({ ok: true });
    });
    vi.stubGlobal("fetch", fetchMock);
    await logoutRemote();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("envia só o id_token ao abrir sessão com o Google", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        expect(url).toContain("/auth/firebase");
        expect(body(init)).toEqual({ id_token: "id-token-google" });
        expect(new Headers(init?.headers).get("Authorization")).toBeNull();
        return Response.json(tokens("a1", "r1"));
      }),
    );
    const session = await sessionFromFirebase("id-token-google");
    expect(session.user.full_name).toBe("Ana Lima");
  });
});

describe("prazo das chamadas à API", () => {
  function hanging() {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
          }),
      ),
    );
  }

  it("falha depois do prazo em vez de esperar para sempre", async () => {
    vi.useFakeTimers();
    try {
      hanging();
      const call = apiFetch("/shipping/quote", { method: "POST", body: {}, auth: false });
      const outcome = expect(call).rejects.toBeInstanceOf(RequestTimeoutError);
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      await outcome;
      expect(toFlowError(await call.catch((error) => error)).message).toBe(
        "A loja não respondeu. Tente de novo em instantes.",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("refresh sem resposta mantém a sessão e não trava", async () => {
    vi.useFakeTimers();
    try {
      persistAuth(tokens("a1", "r1"));
      setAccessForTest(null);
      hanging();
      const restored = restoreSession();
      await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      expect(await restored).toBe(false);
      expect(hasSession()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("erros do login com Google", () => {
  const api = (status: number, message: string, code = "error") =>
    new ApiError(status, { error: { code, message, request_id: "req-1" } }, "Falha");

  it("trata cada status do contrato", () => {
    expect(googleLoginError(api(401, "Token Firebase expirado.")).message).toBe("Sua entrada expirou. Entre de novo.");
    expect(googleLoginError(api(401, "Conta bloqueada ou encerrada.")).message).toBe("Conta bloqueada ou encerrada.");
    expect(googleLoginError(api(403, "Conta encerrada.")).message).toBe("Conta encerrada.");
    expect(googleLoginError(api(409, "E-mail ligado a outra conta."))).toEqual({
      message: "E-mail ligado a outra conta.",
      emailOption: true,
    });
    expect(googleLoginError(api(429, "Too many")).message).toBe("Muitas tentativas. Aguarde um momento e tente de novo.");
    expect(googleLoginError(api(503, "down")).message).toBe("Entrada indisponível agora. Tente mais tarde.");
    expect(api(409, "x").requestId).toBe("req-1");
  });

  it("trata o pop-up fechado", () => {
    expect(googleLoginError({ code: "auth/popup-closed-by-user" }).message).toBe("Entrada com Google cancelada.");
  });
});
