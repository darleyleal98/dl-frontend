import Link from "next/link";
import { CookieLink } from "@/features/shell/components/CookieLink";
import { IconInstagram, IconPinterest } from "@/features/shell/components/Icons";
import { Logo } from "@/features/shell/components/Logo";
import { getCategories } from "@/features/catalog/queries";
import { social } from "@/features/shell/social";

const marks = { instagram: IconInstagram, pinterest: IconPinterest };

export function Footer() {
  const categories = getCategories();
  const groups = [
    {
      label: "Explorar",
      links: [
        { href: "/house", label: "Casa" },
        ...categories.map((category) => ({
          href: `/category/${category.slug}`,
          label: category.nav,
        })),
      ],
    },
    {
      label: "Minha conta",
      links: [
        { href: "/account", label: "Minha conta" },
        { href: "/favorites", label: "Favoritos" },
        { href: "/cart", label: "Sacola" },
      ],
    },
    {
      label: "A marca",
      links: [
        { href: "/about", label: "Sobre Darley Leal" },
        { href: "/contact", label: "Contato" },
      ],
    },
    {
      label: "Atendimento",
      links: [
        { href: "/policies#shipping", label: "Entregas" },
        { href: "/policies#returns", label: "Trocas e devoluções" },
        { href: "/policies#payment", label: "Formas de pagamento" },
      ],
    },
  ];

  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-brand">
          <Link href="/" aria-label="Darley Leal, início">
            <Logo variant="principal" />
          </Link>
          <p className="footer-sign">Poucas coisas. Bem escolhidas.</p>
          <p className="footer-lede">Moda, casa e escolhas para viver bem.</p>
          <ul className="social">
            {social.map((rede) => {
              const Mark = marks[rede.id];
              return (
                <li key={rede.id}>
                  <a
                    className="icon-btn"
                    href={rede.href}
                    aria-label={rede.label}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Mark />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>

        <hr className="footer-rule" />

        <nav className="footer-nav" aria-label="Rodapé">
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
          <p className="fine">© {new Date().getFullYear()} Darley Leal</p>
          <nav className="footer-legal" aria-label="Informações legais">
            <Link href="/policies#privacy">Privacidade</Link>
            <Link href="/policies#terms">Termos</Link>
            <CookieLink />
          </nav>
        </div>
      </div>
    </footer>
  );
}
