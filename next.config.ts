import type { NextConfig } from "next";
import { dirname } from "path";
import { fileURLToPath } from "url";
import { securityHeaders } from "./shared/security";

const root = dirname(fileURLToPath(import.meta.url));
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: root,
  images: { unoptimized: true },
  ...(basePath
    ? { output: "export", basePath, trailingSlash: true }
    : {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: securityHeaders(apiBase, process.env.NODE_ENV !== "production"),
            },
          ];
        },
      }),
};

export default nextConfig;
