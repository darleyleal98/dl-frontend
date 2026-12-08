import type { NextConfig } from "next";
import { dirname } from "path";
import { fileURLToPath } from "url";

const root = dirname(fileURLToPath(import.meta.url));
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: root,
  images: { unoptimized: true },
  ...(basePath ? { output: "export", basePath, trailingSlash: true } : {}),
};

export default nextConfig;
