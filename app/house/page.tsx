import Link from "next/link";
import { Tx } from "@/features/shell/i18n";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { getCategories, getProductsByCategory } from "@/features/catalog/queries";

export const metadata = {
  title: "Casa",
  description: "Os aromas, texturas e elementos que constroem a atmosfera da casa.",
};

export default function HousePage() {
  const groups = getCategories().filter((category) => category.line === "casa");

  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1><Tx>A atmosfera dos pequenos detalhes.</Tx></h1>
        <p className="lede">
          <Tx>
            Uma casa também expressa personalidade. Os aromas, objetos, texturas e elementos que escolhemos ajudam a construir ambientes que acolhem e refletem nossa maneira de viver.
          </Tx>
        </p>
      </header>
      {groups.map((group) => (
        <section className="group" key={group.slug}>
          <header className="group-head">
            <h2><Tx>{group.nav}</Tx></h2>
            <Link className="text-link" href={`/category/${group.slug}`}>
              <Tx>Conheça a seleção.</Tx>
            </Link>
          </header>
          <div className="product-grid">
            {getProductsByCategory(group.slug).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      ))}
      <p className="editorial">
        <Link className="text-link" href="/category/vestuario">
          <Tx>Explore Vestir.</Tx>
        </Link>
      </p>
    </div>
  );
}
