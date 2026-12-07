import { notFound } from "next/navigation";
import { CatalogView } from "@/features/catalog/components/CatalogView";
import { getCategories, getCategory, getProductsByCategory } from "@/features/catalog/queries";

export function generateStaticParams() {
  return getCategories().map((category) => ({ slug: category.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) return {};
  return { title: category.name, description: category.description };
}

export default async function CategoryPage({ params }) {
  const { slug } = await params;
  const category = getCategory(slug);
  if (!category) notFound();
  return <CatalogView category={category} products={getProductsByCategory(slug)} />;
}
