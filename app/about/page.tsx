import Link from "next/link";
import { Tx } from "@/features/shell/i18n";

const principles = [
  {
    title: "Estética",
    text: "Beleza na simplicidade e atenção aos detalhes.",
  },
  {
    title: "Qualidade",
    text: "Escolhas bem feitas, que fazem sentido.",
  },
  {
    title: "Autocuidado",
    text: "Cuidar de si e valorizar o próprio tempo.",
  },
  {
    title: "Atemporalidade",
    text: "Além das tendências, o que permanece.",
  },
];

export const metadata = {
  title: "Sobre",
  description: "Uma marca inspirada pela estética, pelo cuidado e pelas escolhas que tornam o cotidiano especial.",
};

export default function AboutPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1><Tx>Sobre Darley Leal</Tx></h1>
      </header>
      <div className="prose prose-center">
        <p>
          <Tx>Uma marca inspirada pela estética, pelo cuidado e pelas escolhas que tornam o cotidiano especial.</Tx>
        </p>
        <p>
          <Tx>Moda, casa e lifestyle reunidos por um olhar que valoriza a simplicidade, a qualidade e os detalhes.</Tx>
        </p>
        <p className="sign"><Tx>Poucas coisas. Bem escolhidas.</Tx></p>
      </div>
      <section className="editorial">
        <h2><Tx>Nossos valores</Tx></h2>
        <ul className="pillars">
          {principles.map((principle) => (
            <li key={principle.title}>
              <h3><Tx>{principle.title}</Tx></h3>
              <p><Tx>{principle.text}</Tx></p>
            </li>
          ))}
        </ul>
      </section>
      <p className="editorial">
        <Link className="text-link" href="/curation">
          <Tx>Conheça nossas escolhas.</Tx>
        </Link>
      </p>
    </div>
  );
}
