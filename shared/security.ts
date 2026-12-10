const DEFAULT_API = "https://dl-backend-je3n.onrender.com/api/v1";

export function resolveApiBase(raw: string | undefined, production: boolean): string {
  const fallback = DEFAULT_API;
  const candidate = (raw || fallback).trim().replace(/\/$/, "");
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return fallback;
  }
  if (url.username || url.password || url.search || url.hash) return fallback;
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  const https = url.protocol === "https:";
  const devHttp = !production && url.protocol === "http:" && local;
  if (!https && !devHttp) return fallback;
  const path = url.pathname.replace(/\/$/, "");
  return `${url.origin}${path}`;
}

export function safeApiPath(path: string): string {
  const value = String(path || "").trim();
  if (!value.startsWith("/") || value.startsWith("//")) {
    throw new Error("Não foi possível concluir. Tente de novo.");
  }
  if (/[\\\s\u0000]/.test(value) || value.includes("://") || value.includes("@")) {
    throw new Error("Não foi possível concluir. Tente de novo.");
  }
  return value;
}

export function safeReturnPath(value: string | null | undefined): string {
  if (!value) return "/";
  let decoded = value.trim();
  if (decoded.length > 300) return "/";
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    return "/";
  }
  if (decoded.length > 300 || !decoded.startsWith("/") || decoded.startsWith("//") || decoded.startsWith("/\\")) {
    return "/";
  }
  if (/[\\\s\u0000@]/.test(decoded) || decoded.includes("://")) return "/";
  const path = decoded.split("?")[0];
  if (path === "/account" || path.startsWith("/account/")) return "/";
  return decoded;
}

export function safeLink(value: string | undefined): string {
  if (!value) return "";
  const text = value.trim();
  if (text.startsWith("/") && !text.startsWith("//") && !text.startsWith("/\\") && !/[\\\s\u0000]/.test(text) && !text.includes("://")) {
    return text;
  }
  try {
    const url = new URL(text);
    if (url.protocol !== "https:") return "";
    if (url.username || url.password) return "";
    return url.toString();
  } catch {
    return "";
  }
}

export function boundText(value: string, max: number): string {
  return String(value || "").trim().slice(0, max);
}

export function safeMediaFolder(folder: string): string {
  return /^[a-z0-9-]{1,32}$/.test(folder) ? folder : "home";
}

export function safeHttps(value: string | undefined): string {
  const link = safeLink(value);
  return link.startsWith("https://") ? link : "";
}

export function paymentBody(method: string | undefined): { method: string } {
  if (method === "card" || method === "pix" || method === "boleto") return { method };
  return { method: "" };
}

export function networkMessage(offline: boolean, fallback: string): string {
  return offline ? "Sem conexão. Verifique a rede." : fallback;
}

export function contentSecurityPolicy(apiBase: string, development = false): string {
  let origin = "https://dl-backend-je3n.onrender.com";
  try {
    origin = new URL(resolveApiBase(apiBase, true)).origin;
  } catch {
    origin = "https://dl-backend-je3n.onrender.com";
  }
  const script = development
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.gstatic.com https://www.google.com https://accounts.google.com https://*.firebaseapp.com"
    : "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com https://www.google.com https://accounts.google.com https://*.firebaseapp.com";
  const connect = [
    "connect-src 'self'",
    origin,
    "https://viacep.com.br",
    "https://identitytoolkit.googleapis.com",
    "https://securetoken.googleapis.com",
    "https://www.googleapis.com",
    "https://firebase.googleapis.com",
    "https://firebaseinstallations.googleapis.com",
    "https://accounts.google.com",
    "https://*.firebaseapp.com",
    development ? "ws: http://localhost:* http://127.0.0.1:*" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    script,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: blob: https:",
    connect,
    "frame-src https://accounts.google.com https://*.google.com https://*.firebaseapp.com",
    "upgrade-insecure-requests",
  ].join("; ");
}

export function securityHeaders(apiBase: string, development = false): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(apiBase, development) },
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), usb=(), interest-cohort=()",
    },
  ];
}
