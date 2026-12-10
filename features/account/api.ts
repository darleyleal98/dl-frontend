import { apiFetch } from "@/shared/api/client";
import { readRefreshToken } from "@/shared/api/storage";
import type { ApiUser, TokenResponse } from "@/shared/api/types";

export type ForgotPasswordResponse = {
  message: string;
  reset_token?: string | null;
  reset_url?: string | null;
};

export async function login(email: string, password: string): Promise<TokenResponse> {
  return apiFetch<TokenResponse>("/auth/login", {
    method: "POST",
    auth: false,
    body: { email, password },
  });
}

export async function register(
  email: string,
  password: string,
  fullName?: string,
): Promise<TokenResponse> {
  return apiFetch<TokenResponse>("/auth/register", {
    method: "POST",
    auth: false,
    body: {
      email,
      password,
      ...(fullName ? { full_name: fullName } : {}),
    },
  });
}

export async function sessionFromFirebase(idToken: string): Promise<TokenResponse> {
  return apiFetch<TokenResponse>("/auth/firebase", {
    method: "POST",
    auth: false,
    body: { id_token: idToken },
  });
}

export async function forgotPassword(email: string): Promise<ForgotPasswordResponse> {
  return apiFetch<ForgotPasswordResponse>("/auth/forgot-password", {
    method: "POST",
    auth: false,
    body: { email },
  });
}

export async function resetPassword(token: string, password: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/auth/reset-password", {
    method: "POST",
    auth: false,
    body: { token, password },
  });
}

export async function fetchMe(): Promise<ApiUser> {
  return apiFetch<ApiUser>("/me", { method: "GET", auth: true });
}

/** Access token no header e refresh token no corpo: a API encerra a sessão pelos dois. */
export async function logoutRemote(): Promise<void> {
  const refreshToken = readRefreshToken();
  if (!refreshToken) return;
  try {
    await apiFetch<{ ok: boolean }>("/auth/logout", {
      method: "POST",
      auth: true,
      body: { refresh_token: refreshToken },
    });
  } catch {
    // limpeza local segue mesmo se remoto falhar
  }
}
