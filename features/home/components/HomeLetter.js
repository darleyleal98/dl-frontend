"use client";

import { useSearchParams } from "next/navigation";
import { Letter } from "@/features/content/components/Letter";
import { letters } from "@/features/content/letters";

export function HomeLetter() {
  const carta = useSearchParams().get("carta");
  const letter = carta === "welcome" || carta === "registration" ? letters[carta] : null;
  if (!letter) return null;
  return (
    <div className="wrap">
      <Letter letter={letter} />
    </div>
  );
}
