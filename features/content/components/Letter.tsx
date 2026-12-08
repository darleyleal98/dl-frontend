import type { ReactNode } from "react";

type LetterContent = {
  kicker: string;
  title: string;
  paragraphs: string[];
};

export function Letter({ letter, children }: { letter: LetterContent; children?: ReactNode }) {
  return (
    <article className="letter">
      <p className="kicker">{letter.kicker}</p>
      <p className="letter-brand">Darley Leal</p>
      <span className="filete" />
      <h2>{letter.title}</h2>
      {letter.paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {children}
      <p className="sign">Poucas coisas. Bem escolhidas.</p>
    </article>
  );
}
