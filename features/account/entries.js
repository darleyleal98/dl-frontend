export const entries = [
  { id: "google", label: "Google" },
  { id: "outlook", label: "Outlook" },
  { id: "apple", label: "Apple" },
];

export function entryLabel(id) {
  return entries.find((entry) => entry.id === id)?.label || "";
}
