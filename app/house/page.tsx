import Link from "next/link";
import { Tx } from "@/features/shell/i18n";
import { HouseCatalog } from "@/features/catalog/components/CatalogPages";

export const metadata = {
  title: "Casa",
  description: "Os aromas, texturas e elementos que constroem a atmosfera da casa.",
};

export default function HousePage() {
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
      <HouseCatalog />
      <p className="editorial">
        <Link className="text-link" href="/category/vestuario">
          <Tx>Explore Vestir.</Tx>
        </Link>
      </p>
    </div>
  );
}
