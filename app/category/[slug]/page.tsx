import { CategoryCatalog } from "@/features/catalog/components/CatalogPages";
import { brandCategorySlugs, getCategory } from "@/features/catalog/queries";

/** A exportação estática só gera as categorias da marca. As da API abrem no servidor. */
export function generateStaticParams() {
  return brandCategorySlugs().map((slug) => ({ slug }));
}

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) return {};
  return { title: category.name, description: category.description };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  return <CategoryCatalog slug={slug} />;
}
