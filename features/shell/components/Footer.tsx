"use client";

import Link from "next/link";
import { CookieLink } from "@/features/shell/components/CookieLink";
import { useTx } from "@/features/shell/i18n";
import { IconInstagram } from "@/features/shell/components/Icons";
import { Logo } from "@/features/shell/components/Logo";
import { getCategories } from "@/features/catalog/queries";
import { social } from "@/features/shell/social";

const marks: Record<string, typeof IconInstagram> = { instagram: IconInstagram };

export function Footer() {
  const tx = useTx();
  const categories = getCategories();
  const groups = [
    {
      label: tx("Explorar"),
      links: [
        { href: "/house", label: tx("Casa") },
        ...categories.map((category) => ({
          href: `/category/${category.slug}`,
          label: tx(category.nav),
        })),
      ],
    },
    {
      label: tx("Minha conta"),
      links: [
        { href: "/account", label: tx("Minha conta") },
        { href: "/favorites", label: tx("Favoritos") },
        { href: "/cart", label: tx("Sacola") },
      ],
    },
    {
      label: tx("A marca"),
      links: [
        { href: "/about", label: tx("Sobre Darley Leal") },
        { href: "/contact", label: tx("Contato") },
      ],
    },
    {
      label: tx("Atendimento"),
      links: [
        { href: "/policies#shipping", label: tx("Entregas") },
        { href: "/policies#returns", label: tx("Trocas e devoluções") },
        { href: "/policies#payment", label: tx("Formas de pagamento") },
      ],
    },
  ];

  return (
    <footer className="site-footer">
      <div className="wrap">
        <nav className="footer-nav" aria-label={tx("Rodapé")}>
          {groups.map((group) => (
            <div className="footer-col" key={group.label}>
              <p className="footer-head">{group.label}</p>
              {group.links.map((item) => (
                <Link key={item.href} href={item.href}>
                  {item.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <hr className="footer-rule" />

        <div className="footer-base">
          <div className="fine footer-copy">
            <ul className="social">
              {social.map((rede) => {
                const Mark = marks[rede.id];
                return (
                  <li key={rede.id}>
                    <a
                      className="icon-btn"
                      href={rede.href}
                      aria-label={tx(rede.label)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Mark />
                    </a>
                  </li>
                );
              })}
            </ul>
            <Link href="/" aria-label={tx("Darley Leal, início")}>
              <Logo variant="monogram" />
            </Link>
            <span>© {new Date().getFullYear()} Darley Leal</span>
          </div>
          <nav className="footer-legal" aria-label={tx("Informações legais")}>
            <Link href="/policies#privacy">{tx("Privacidade")}</Link>
            <Link href="/policies#terms">{tx("Termos")}</Link>
            <CookieLink />
          </nav>
        </div>
      </div>
    </footer>
  );
}
