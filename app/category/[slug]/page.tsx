import { notFound } from "next/navigation";
import { CatalogView } from "@/features/catalog/components/CatalogView";
import { getCategories, getCategory, getProductsByCategory } from "@/features/catalog/queries";

export function generateStaticParams() {
  return getCategories().map((category) => ({ slug: category.slug }));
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
  const category = getCategory(slug);
  if (!category) notFound();
  return <CatalogView category={category} products={getProductsByCategory(slug)} />;
}
