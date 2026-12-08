export const entries = [
  { id: "google", label: "Google" },
  { id: "outlook", label: "Outlook" },
  { id: "apple", label: "Apple" },
];

export function entryLabel(id: string) {
  return entries.find((entry) => entry.id === id)?.label || "";
}
