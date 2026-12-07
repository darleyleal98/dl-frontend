import { notFound } from "next/navigation";
import { ProductDetail } from "@/features/product/components/ProductDetail";
import { getProduct, getProducts, getRelated } from "@/features/catalog/queries";

export function generateStaticParams() {
  return getProducts().map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return {};
  return { title: product.name, description: product.short };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();
  return <ProductDetail product={product} related={getRelated(product)} />;
}
