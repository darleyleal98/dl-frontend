export const entries = [{ id: "google", label: "Continuar com o Google" }];

export function entryLabel(id: string) {
  return entries.find((entry) => entry.id === id)?.label || "";
}
