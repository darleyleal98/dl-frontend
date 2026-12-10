"use client";

import type { ReactNode } from "react";
import { useTx } from "@/features/shell/i18n";

type LetterContent = {
  kicker: string;
  title: string;
  paragraphs: string[];
};

export function Letter({ letter, children }: { letter: LetterContent; children?: ReactNode }) {
  const tx = useTx();
  return (
    <article className="letter">
      <p className="kicker">{tx(letter.kicker)}</p>
      <p className="letter-brand">Darley Leal</p>
      <span className="filete" />
      <h2>{tx(letter.title)}</h2>
      {letter.paragraphs.map((paragraph) => (
        <p key={paragraph}>{tx(paragraph)}</p>
      ))}
      {children}
      <p className="sign">{tx("Poucas coisas. Bem escolhidas.")}</p>
    </article>
  );
}
