import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { getCategories, getFeatured } from "@/lib/catalog";

const pillars = [
  { title: "Detalhe", text: "O acabamento é a mensagem." },
  { title: "Contenção", text: "Um elemento a menos é a primeira opção." },
  { title: "Calor", text: "Cores de madeira, couro, linho e cera." },
  { title: "Permanência", text: "Nada que envelheça numa estação." },
];

export default function HomePage() {
  const categories = getCategories();
  const featured = getFeatured();

  return (
    <>
      <section className="hero wrap">
        <img src="/images/hero-casa.jpg" alt="Vela em vidro sobre linho, com luz natural" />
        <div className="hero-copy">
          <h1>
            Poucas coisas.
            <br />
            Bem escolhidas.
          </h1>
          <span className="filete" />
          <p className="lede">
            Uma casa pequena. Velas, objetos e vestir masculino, pelo mesmo critério.
          </p>
          <Link className="btn" href="/casa">
            Ver a casa
          </Link>
        </div>
      </section>

      <section className="section wrap">
        <header className="section-head">
          <h2>As linhas</h2>
        </header>
        <div className="category-grid">
          {categories.map((category) => (
            <Link className="category-card" key={category.slug} href={`/categoria/${category.slug}`}>
              <img src={category.image} alt={category.imageAlt} />
              <p className="kicker">Linha {category.lineLabel}</p>
              <h3>{category.nav}</h3>
            </Link>
          ))}
        </div>
      </section>

      <section className="section wrap">
        <header className="section-head">
          <p className="kicker">Seleção</p>
          <h2>Peças em destaque</h2>
        </header>
        <div className="product-grid">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="band band-sand">
        <div className="wrap editorial">
          <img src="/images/hero-vestuario.jpg" alt="Punho de camisa de linho" />
          <div className="hero-copy">
            <p className="kicker">Linha vestuário</p>
            <h2>Punho, gola, costura.</h2>
            <p className="lede">Mais detalhe que pose. O caimento fica à vista.</p>
            <Link className="text-link" href="/categoria/vestuario">
              Ver as peças
            </Link>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="wrap editorial">
          <img src="/images/amber-wood.jpg" alt="Vela em vidro com cera clara" />
          <div className="hero-copy">
            <p className="kicker">Para o fim do dia</p>
            <h2>Uma vela para o fim do dia.</h2>
            <p className="lede">A casa começa pelas velas e segue, sem mudar de voz, para os objetos.</p>
            <Link className="text-link" href="/categoria/casa-fragrancias">
              Ver fragrâncias
            </Link>
          </div>
        </div>
      </section>

      <section className="section wrap">
        <ul className="pillars">
          {pillars.map((pillar) => (
            <li key={pillar.title}>
              <h3>{pillar.title}</h3>
              <p>{pillar.text}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
