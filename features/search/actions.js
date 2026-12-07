"use server";

import { redirect } from "next/navigation";

export async function searchAction(formData) {
  const query = String(formData.get("q") || "").trim();
  if (!query) redirect("/search");
  redirect(`/search?q=${encodeURIComponent(query)}`);
}
