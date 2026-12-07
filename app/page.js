import Link from "next/link";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { Letter } from "@/features/content/components/Letter";
import { letters } from "@/features/content/letters";
import { HeroCarousel } from "@/features/home/components/HeroCarousel";
import { getCategories, getFeatured } from "@/features/catalog/queries";

const lines = [
  {
    href: "/house",
    image: "/images/hero-casa.jpg",
    alt: "Vela em vidro sobre linho, com luz natural lateral",
    name: "Casa",
    text: "A atmosfera dos pequenos detalhes.",
  },
  {
    href: "/category/vestuario",
    image: "/images/hero-vestuario.jpg",
    alt: "Punho de camisa de linho",
    name: "Vestir",
    text: "Estilo que permanece.",
  },
];

export default async function HomePage({ searchParams }) {
  const params = await searchParams;
  const carta = params?.carta;
  const letter = carta === "welcome" || carta === "registration" ? letters[carta] : null;
  const categories = getCategories();
  const featured = getFeatured();

  return (
    <>
      {letter ? (
        <div className="wrap">
          <Letter letter={letter} />
        </div>
      ) : null}
      <section className="hero wrap">
        <HeroCarousel />
        <div className="hero-copy">
          <h1>
            Poucas coisas.
            <br />
            Bem escolhidas.
          </h1>
          <span className="filete" />
          <p className="lede">
            Uma maneira de viver que valoriza a estética, o cuidado e os detalhes presentes nas
            escolhas do cotidiano.
          </p>
          <div className="line-grid">
            {lines.map((line) => (
              <Link className="category-card" key={line.href} href={line.href}>
                <img src={line.image} alt={line.alt} />
                <h2>{line.name}</h2>
                <p>{line.text}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section wrap">
        <header className="section-head">
          <h2>As linhas</h2>
        </header>
        <div className="category-grid">
          {categories.map((category) => (
            <Link className="category-card" key={category.slug} href={`/category/${category.slug}`}>
              <img src={category.image} alt={category.imageAlt} />
              <p className="kicker">{category.eyebrow}</p>
              <h3>{category.nav}</h3>
            </Link>
          ))}
        </div>
      </section>

      <section className="section wrap">
        <div className="editorial">
          <h2>A beleza está na maneira de viver.</h2>
          <p className="lede">
            Vestir-se bem, cuidar de si e construir ambientes que transmitam identidade. Diferentes
            escolhas, conectadas por um mesmo olhar.
          </p>
        </div>
      </section>

      <section className="section wrap">
        <div className="product-grid">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      <section className="band">
        <div className="wrap editorial">
          <div className="life-row">
            <img src="/images/hero-casa.jpg" alt="Vela em vidro sobre linho, com luz natural lateral" />
            <img src="/images/bandeja.jpg" alt="Bandeja de nogueira sobre pedra clara" />
            <img src="/images/santal.jpg" alt="Difusor de vidro com varetas, sobre linho" />
          </div>
          <h2>O cotidiano merece atenção.</h2>
          <p className="lede">
            Entre momentos de pausa, referências, ambientes e escolhas pessoais, encontramos beleza
            nas pequenas experiências que compõem a vida.
          </p>
        </div>
      </section>
    </>
  );
}
