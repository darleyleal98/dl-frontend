export function searchPath(query: string | null | undefined) {
  const q = String(query || "").trim();
  if (!q) return "/search";
  return `/search?q=${encodeURIComponent(q)}`;
}
