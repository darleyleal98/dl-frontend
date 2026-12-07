import Link from "next/link";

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
        <h1>Sobre Darley Leal</h1>
      </header>
      <div className="prose prose-center">
        <p>
          Uma marca inspirada pela estética, pelo cuidado e pelas escolhas que tornam o cotidiano
          especial.
        </p>
        <p>
          Moda, casa e lifestyle reunidos por um olhar que valoriza a simplicidade, a qualidade e os
          detalhes.
        </p>
        <p className="sign">Poucas coisas. Bem escolhidas.</p>
      </div>
      <section className="editorial">
        <h2>Nossos valores</h2>
        <ul className="pillars">
          {principles.map((principle) => (
            <li key={principle.title}>
              <h3>{principle.title}</h3>
              <p>{principle.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <p className="editorial">
        <Link className="text-link" href="/curation">
          Conheça nossas escolhas.
        </Link>
      </p>
    </div>
  );
}
