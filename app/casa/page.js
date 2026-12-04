import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { getCategories, getProductsByCategory } from "@/lib/catalog";

export const metadata = {
  title: "Casa",
  description: "Velas, aromatizantes e objetos da linha casa.",
};

export default function CasaPage() {
  const groups = getCategories().filter((category) => category.line === "casa");

  return (
    <div className="wrap page">
      <header className="page-intro">
        <p className="kicker">
          <span>Darley Leal</span>
          <span className="brand-dot" aria-hidden="true" />
          <span>Casa</span>
        </p>
        <h1>A casa</h1>
        <p className="lede">Velas, aromatizantes e objetos. O mesmo critério, duas prateleiras.</p>
      </header>
      {groups.map((group) => (
        <section className="group" key={group.slug}>
          <header className="group-head">
            <h2>{group.nav}</h2>
            <Link className="text-link" href={`/categoria/${group.slug}`}>
              Ver tudo
            </Link>
          </header>
          <div className="product-grid">
            {getProductsByCategory(group.slug).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
