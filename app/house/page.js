import Link from "next/link";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { getCategories, getProductsByCategory } from "@/features/catalog/queries";

export const metadata = {
  title: "Casa",
  description: "Velas, fragrâncias e decoração da linha casa.",
};

export default function HousePage() {
  const groups = getCategories().filter((category) => category.line === "casa");

  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>A casa</h1>
        <p className="lede">Velas, fragrâncias e decoração, pelo mesmo critério.</p>
      </header>
      {groups.map((group) => (
        <section className="group" key={group.slug}>
          <header className="group-head">
            <h2>{group.nav}</h2>
            <Link className="text-link" href={`/category/${group.slug}`}>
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
