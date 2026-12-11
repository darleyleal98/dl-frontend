import { ProductCatalog } from "@/features/catalog/components/CatalogPages";
import { brandProductSlugs } from "@/features/catalog/queries";

/** A exportação estática só gera os slugs da marca. As peças da API abrem no servidor. */
export function generateStaticParams() {
  return brandProductSlugs().map((slug) => ({ slug }));
}

type PageProps = { params: Promise<{ slug: string }> };

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;
  return <ProductCatalog slug={decodeURIComponent(slug)} />;
}
