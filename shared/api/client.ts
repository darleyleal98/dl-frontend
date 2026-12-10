import {
  clearSession,
  persistAuth,
  readAccessToken,
  readAccount,
  readRefreshToken,
} from "@/shared/api/storage";
import type { ApiErrorBody, TokenResponse } from "@/shared/api/types";
import { resolveApiBase, safeApiPath } from "@/shared/security";

export class ApiError extends Error {
  status: number;
  code: string;
  details: { field?: string; issue?: string }[];
  requestId?: string;

  constructor(status: number, body: ApiErrorBody | null, fallback: string) {
    const message = body?.error?.message || fallback;
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = body?.error?.code || "http_error";
    this.details = body?.error?.details || [];
    this.requestId = body?.error?.request_id || undefined;
  }
}

function apiBase(): string {
  return resolveApiBase(process.env.NEXT_PUBLIC_API_BASE_URL, process.env.NODE_ENV === "production");
}

function apiUrl(path: string): string {
  return `${apiBase()}${safeApiPath(path.startsWith("/") ? path : `/${path}`)}`;
}

type ApiFetchOptions = {
  method?: string;
  body?: unknown;
  auth?: boolean;
  headers?: Record<string, string>;
  /** Evita loop infinito no refresh. */
  _retried?: boolean;
};

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Estes status dizem que o refresh token não vale mais. Rede, 429 e 5xx não apagam a sessão. */
const REJECTED_REFRESH = new Set([400, 401, 403, 404, 422]);

let refreshTask: Promise<string | null> | null = null;

/** Uma renovação por vez: chamadas que recebem 401 juntas esperam a mesma. */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshTask) {
    refreshTask = withRefreshLock(refreshAccessTokenOnce).finally(() => {
      refreshTask = null;
    });
  }
  return refreshTask;
}

/** Outra aba pode girar o mesmo refresh token. O lock do navegador serializa entre abas. */
async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (!locks?.request) return task();
  return locks.request("dl-refresh", task) as Promise<T>;
}

async function refreshAccessTokenOnce(): Promise<string | null> {
  const refreshToken = readRefreshToken();
  if (!refreshToken) return null;
  let response: Response;
  try {
    response = await fetch(`${apiBase()}/auth/refresh`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "Accept-Language": "pt-BR",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
  } catch {
    return null;
  }
  const data = (await parseJson(response)) as TokenResponse | null;
  if (response.ok && data?.access_token && data.refresh_token && data.user) {
    persistAuth(data, { provider: readAccount()?.provider });
    return data.access_token;
  }
  if (response.ok || REJECTED_REFRESH.has(response.status)) clearSession();
  return null;
}

/** Ao abrir o site com refresh token guardado, recupera o access token sem pedir login. */
export async function restoreSession(): Promise<boolean> {
  if (readAccessToken()) return true;
  if (!readRefreshToken()) return false;
  return Boolean(await refreshAccessToken());
}

async function bearer(): Promise<string | null> {
  const current = readAccessToken();
  if (current) return current;
  if (!readRefreshToken()) return null;
  return refreshAccessToken();
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": "pt-BR",
    ...(options.headers || {}),
  };

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (options.auth !== false) {
    const token = await bearer();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(apiUrl(path), {
    method: options.method || (options.body !== undefined ? "POST" : "GET"),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 401 && options.auth !== false && !options._retried && readRefreshToken()) {
    const next = await refreshAccessToken();
    if (next) {
      return apiFetch<T>(path, { ...options, _retried: true });
    }
  }

  const data = await parseJson(response);
  if (!response.ok) {
    throw new ApiError(response.status, data as ApiErrorBody | null, "Falha na requisição.");
  }
  return data as T;
}

/** O navegador define o boundary. Definir Content-Type aqui quebra o arquivo. */
export async function apiUpload<T>(path: string, form: FormData, retried = false): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Accept-Language": "pt-BR",
  };
  const token = await bearer();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(apiUrl(path), {
    method: "POST",
    headers,
    body: form,
  });

  if (response.status === 401 && !retried && readRefreshToken()) {
    const next = await refreshAccessToken();
    if (next) return apiUpload<T>(path, form, true);
  }

  const data = await parseJson(response);
  if (!response.ok) {
    throw new ApiError(response.status, data as ApiErrorBody | null, "Falha na requisição.");
  }
  return data as T;
}
