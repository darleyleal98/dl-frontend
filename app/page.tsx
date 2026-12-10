import { Suspense } from "react";
import Link from "next/link";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { HeroCarousel } from "@/features/home/components/HeroCarousel";
import { HomeLetter } from "@/features/home/components/HomeLetter";
import { PublicHome } from "@/features/home/components/PublicHome";
import { getCategories, getFeatured } from "@/features/catalog/queries";
import { Img, Tx } from "@/features/shell/i18n";
import { asset } from "@/shared/asset";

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

export default function HomePage() {
  const categories = getCategories();
  const featured = getFeatured();

  const page = (
    <>
      <Suspense fallback={null}>
        <HomeLetter />
      </Suspense>
      <section className="hero wrap">
        <HeroCarousel />
        <div className="hero-copy">
          <h1>
            <Tx>Poucas coisas.</Tx>
            <br />
            <Tx>Bem escolhidas.</Tx>
          </h1>
          <span className="filete" />
          <p className="lede">
            <Tx>
              Uma maneira de viver que valoriza a estética, o cuidado e os detalhes presentes nas escolhas do cotidiano.
            </Tx>
          </p>
          <div className="line-grid">
            {lines.map((line) => (
              <Link className="category-card" key={line.href} href={line.href}>
                <Img src={asset(line.image)} alt={line.alt} />
                <h2><Tx>{line.name}</Tx></h2>
                <p><Tx>{line.text}</Tx></p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="section wrap">
        <header className="section-head">
          <h2><Tx>As linhas</Tx></h2>
        </header>
        <div className="category-grid">
          {categories.map((category) => (
            <Link className="category-card" key={category.slug} href={`/category/${category.slug}`}>
              <Img src={asset(category.image)} alt={category.imageAlt} />
              <p className="kicker"><Tx>{category.eyebrow}</Tx></p>
              <h3><Tx>{category.nav}</Tx></h3>
            </Link>
          ))}
        </div>
      </section>

      <section className="section wrap">
        <div className="editorial">
          <h2><Tx>A beleza está na maneira de viver.</Tx></h2>
          <p className="lede">
            <Tx>
              Vestir-se bem, cuidar de si e construir ambientes que transmitam identidade. Diferentes escolhas, conectadas por um mesmo olhar.
            </Tx>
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
            <Img src={asset("/images/hero-casa.jpg")} alt="Vela em vidro sobre linho, com luz natural lateral" />
            <Img src={asset("/images/bandeja.jpg")} alt="Bandeja de nogueira sobre pedra clara" />
            <Img src={asset("/images/santal.jpg")} alt="Difusor de vidro com varetas, sobre linho" />
          </div>
          <h2><Tx>O cotidiano merece atenção.</Tx></h2>
          <p className="lede">
            <Tx>
              Entre momentos de pausa, referências, ambientes e escolhas pessoais, encontramos beleza nas pequenas experiências que compõem a vida.
            </Tx>
          </p>
        </div>
      </section>
    </>
  );

  return <PublicHome fallback={page} />;
}
