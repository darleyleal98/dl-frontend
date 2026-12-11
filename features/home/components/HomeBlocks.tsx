"use client";

import Link from "next/link";
import { CatalogGate } from "@/features/catalog/components/CatalogGate";
import { ProductCard } from "@/features/catalog/components/ProductCard";
import { useCatalog } from "@/features/catalog/useCatalog";
import { useTx } from "@/features/shell/i18n";
import { getCategory, getProduct } from "@/features/catalog/queries";
import {
  plainText,
  type HomeSection,
  type I18nText,
} from "@/features/admin/home";
import type { Language } from "@/features/shell/language";
import { asset } from "@/shared/asset";
import { safeLink } from "@/shared/security";

const lines = {
  casa: {
    href: "/house",
    image: "/images/hero-casa.jpg",
    alt: "Vela em vidro sobre linho, com luz natural lateral",
    name: "Casa",
    text: "A atmosfera dos pequenos detalhes.",
  },
  vestuario: {
    href: "/category/vestuario",
    image: "/images/hero-vestuario.jpg",
    alt: "Punho de camisa de linho",
    name: "Vestir",
    text: "Estilo que permanece.",
  },
} as const;

function copy(value: I18nText | undefined, language: Language) {
  if (!value) return "";
  const chosen = language === "en" && value.en.trim() ? value.en : value.pt;
  return plainText(chosen);
}

function safeHref(value: string | undefined) {
  return safeLink(value);
}

export function HomeBlocks({
  sections,
  language,
  preview = false,
}: {
  sections: HomeSection[];
  language: Language;
  preview?: boolean;
}) {
  return (
    <>
      {sections.map((section) => (
        <HomeBlock key={section.id} section={section} language={language} preview={preview} />
      ))}
    </>
  );
}

function HomeBlock({ section, language, preview }: { section: HomeSection; language: Language; preview: boolean }) {
  useCatalog();
  const tx = useTx();
  const title = copy(section.title_i18n, language);
  const subtitle = copy(section.subtitle_i18n, language);
  const description = copy(section.description_i18n, language);

  if (section.component_type === "editorial_text") {
    const body = "body_i18n" in section.payload ? copy(section.payload.body_i18n, language) : "";
    return (
      <section className="section wrap">
        <div className="editorial">
          {title ? <h2>{title}</h2> : null}
          {subtitle ? <p className="kicker">{subtitle}</p> : null}
          {description ? <p className="lede">{description}</p> : null}
          {body ? <p className="lede">{body}</p> : null}
        </div>
      </section>
    );
  }

  if (section.component_type === "line_cards") {
    const chosen = "lines" in section.payload ? section.payload.lines : [];
    return (
      <section className="section wrap">
        {title ? (
          <header className="section-head">
            <h2>{title}</h2>
          </header>
        ) : null}
        <div className="line-grid">
          {chosen.map((line) => {
            const item = lines[line];
            return (
              <Link className="category-card" key={line} href={item.href}>
                <img src={asset(item.image)} alt={item.alt} />
                <h2>{item.name}</h2>
                <p>{item.text}</p>
              </Link>
            );
          })}
        </div>
      </section>
    );
  }

  if (section.component_type === "product_carousel") {
    const slugs = "product_slugs" in section.payload ? section.payload.product_slugs : [];
    return (
      <section className="section wrap">
        {title ? (
          <header className="section-head">
            <h2>{title}</h2>
          </header>
        ) : null}
        {description ? <p className="lede">{description}</p> : null}
        <CatalogGate>
          {preview && !slugs.length ? <p className="preview-note">{tx("Nenhuma peça escolhida.")}</p> : null}
          <div className="product-grid">
            {slugs.map((slug) => {
              const product = getProduct(slug);
              if (product) return <ProductCard key={slug} product={product} />;
              if (!preview) return null;
              return (
                <p className="preview-note" key={slug}>
                  {tx("{slug} não está à venda no site.", { slug: plainText(slug) })}
                </p>
              );
            })}
          </div>
        </CatalogGate>
      </section>
    );
  }

  if (section.component_type === "category_section" || section.component_type === "collection_grid") {
    const slugs =
      "category_slugs" in section.payload
        ? section.payload.category_slugs
        : "collection_slugs" in section.payload
          ? section.payload.collection_slugs
          : [];
    return (
      <section className="section wrap">
        {title ? (
          <header className="section-head">
            <h2>{title}</h2>
          </header>
        ) : null}
        <div className="category-grid">
          {slugs.map((slug) => {
            const category = getCategory(slug);
            if (!category) {
              return (
                <p className="card-name" key={slug}>
                  {plainText(slug)}
                </p>
              );
            }
            return (
              <Link className="category-card" key={slug} href={`/category/${category.slug}`}>
                <img src={asset(category.image)} alt={category.imageAlt} />
                <p className="kicker">{category.eyebrow}</p>
                <h3>{category.nav}</h3>
              </Link>
            );
          })}
        </div>
      </section>
    );
  }

  if (
    section.component_type === "hero_banner" ||
    section.component_type === "image_section" ||
    section.component_type === "promotional_banner"
  ) {
    const payload = section.payload;
    if ("banner_slug" in payload) {
      return (
        <section className="section wrap editorial">
          {title ? <h2>{title}</h2> : null}
          {subtitle ? <p className="kicker">{subtitle}</p> : null}
          {description ? <p className="lede">{description}</p> : null}
        </section>
      );
    }
    if (!("image_url" in payload) || !("alt_i18n" in payload)) return null;
    const alt = copy(payload.alt_i18n, language);
    const href = safeHref("link_url" in payload ? payload.link_url : "");
    const cta = "cta_i18n" in payload ? copy(payload.cta_i18n, language) : "";
    const align = "align" in payload ? payload.align || "center" : "center";
    const image = payload.image_url ? <img src={payload.image_url} alt={alt} /> : null;
    const figure = (
      <figure className={`home-figure is-${align}`}>
        {href && image ? <Link href={href}>{image}</Link> : image}
        {title || cta ? (
          <figcaption>
            {title ? <h2>{title}</h2> : null}
            {description ? <p>{description}</p> : null}
            {cta && href ? <span className="text-link">{cta}</span> : null}
          </figcaption>
        ) : null}
      </figure>
    );
    return <section className="section wrap">{figure}</section>;
  }

  return null;
}
