export type StockMode = "sob_demanda";

export type Variant = {
  id: string;
  options: Record<string, string>;
  price: number;
  compareAt: number | null;
  stock: number | null;
  stockMode?: StockMode;
  leadDays?: number;
};

export type ProductImage = {
  src: string;
  alt: string;
};

export type Spec = {
  label: string;
  value: string;
};

export type FacetValue = string | string[];

export type Product = {
  id: string;
  slug: string;
  name: string;
  descriptor: string;
  category: string;
  line: "casa" | "vestuario";
  short: string;
  description: string;
  badge?: string | null;
  featuredRank: number;
  soldCount?: number;
  images: ProductImage[];
  facets: Record<string, FacetValue>;
  specs: Spec[];
  variants: Variant[];
  related: string[];
};

export type Category = {
  slug: string;
  line: "casa" | "vestuario";
  lineLabel: string;
  eyebrow: string;
  name: string;
  nav: string;
  description: string;
  sign?: string;
  image: string;
  imageAlt: string;
  filters: { key: string; label: string }[];
};

export type CartLine = {
  productId: string;
  variantId: string;
  qty: number;
};

export type DetailedLine = CartLine & {
  product: Product;
  variant: Variant;
  lineTotal: number;
};
