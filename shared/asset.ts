const base = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function asset(src: string) {
  if (!src || !src.startsWith("/")) return src;
  return `${base}${src}`;
}
