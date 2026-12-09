import { readTokens, writeTokens, clearSession, isFirebaseSession } from "@/shared/api/storage";
import type { ApiErrorBody } from "@/shared/api/types";

const DEFAULT_BASE = "https://dl-backend-je3n.onrender.com/api/v1";

export class ApiError extends Error {
  status: number;
  code: string;
  details: { field?: string; issue?: string }[];

  constructor(status: number, body: ApiErrorBody | null, fallback: string) {
    const message = body?.error?.message || fallback;
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = body?.error?.code || "http_error";
    this.details = body?.error?.details || [];
  }
}

function apiBase(): string {
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_BASE).replace(/\/$/, "");
  return base;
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

async function refreshAccessToken(): Promise<string | null> {
  const tokens = readTokens();
  if (!tokens?.access_token) return null;

  if (isFirebaseSession()) {
    try {
      const { getFirebaseAuth } = await import("@/shared/firebase/client");
      const user = getFirebaseAuth().currentUser;
      if (!user) {
        clearSession();
        return null;
      }
      const next = await user.getIdToken(true);
      writeTokens({ access_token: next, refresh_token: "firebase" });
      return next;
    } catch {
      clearSession();
      return null;
    }
  }

  if (!tokens.refresh_token) return null;
  const response = await fetch(`${apiBase()}/auth/refresh`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      "Accept-Language": "pt-BR",
    },
    body: JSON.stringify({ refresh_token: tokens.refresh_token }),
  });
  const data = (await parseJson(response)) as {
    access_token?: string;
    refresh_token?: string;
  } | null;
  if (!response.ok || !data?.access_token || !data.refresh_token) {
    clearSession();
    return null;
  }
  writeTokens({
    access_token: data.access_token,
    refresh_token: data.refresh_token,
  });
  return data.access_token;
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
    const tokens = readTokens();
    if (tokens?.access_token) {
      headers.Authorization = `Bearer ${tokens.access_token}`;
    }
  }

  const response = await fetch(`${apiBase()}${path.startsWith("/") ? path : `/${path}`}`, {
    method: options.method || (options.body !== undefined ? "POST" : "GET"),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 401 && options.auth !== false && !options._retried) {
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
