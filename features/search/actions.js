export function searchPath(query) {
  const q = String(query || "").trim();
  if (!q) return "/search";
  return `/search?q=${encodeURIComponent(q)}`;
}
