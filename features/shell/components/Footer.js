import Link from "next/link";
import { CookieButton } from "@/features/shell/components/CookieButton";
import { IconInstagram, IconPinterest } from "@/features/shell/components/Icons";
import { Logo } from "@/features/shell/components/Logo";
import { getCategories } from "@/features/catalog/queries";
import { social } from "@/features/shell/social";

const marks = { instagram: IconInstagram, pinterest: IconPinterest };

export function Footer() {
  const categories = getCategories();
  return (
    <footer className="site-footer">
      <div className="wrap footer-top">
        <div className="footer-brand">
          <Link href="/" aria-label="Darley Leal, início">
            <Logo variant="principal" />
          </Link>
          <span className="filete" />
          <p className="footer-head">Redes</p>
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

        <div className="footer-cols">
          <nav className="footer-col" aria-label="Catálogo">
            <p className="footer-head">Catálogo</p>
            <Link href="/house">Casa</Link>
            {categories.map((category) => (
              <Link key={category.slug} href={`/category/${category.slug}`}>
                {category.nav}
              </Link>
            ))}
          </nav>
          <nav className="footer-col" aria-label="Minha conta">
            <p className="footer-head">Conta</p>
            <Link href="/account">Conta</Link>
            <Link href="/favorites">Favoritos</Link>
            <Link href="/cart">Sacola</Link>
          </nav>
          <nav className="footer-col" aria-label="Institucional">
            <p className="footer-head">Institucional</p>
            <Link href="/about">Sobre</Link>
            <Link href="/contact">Contato</Link>
          </nav>
          <nav className="footer-col" aria-label="Informações">
            <p className="footer-head">Informações</p>
            <Link href="/policies#shipping">Entregas</Link>
            <Link href="/policies#returns">Trocas</Link>
            <Link href="/policies#privacy">Privacidade</Link>
            <Link href="/policies#payment">Pagamento</Link>
          </nav>
        </div>
      </div>

      <div className="wrap footer-base">
        <p className="fine">© {new Date().getFullYear()} Darley Leal</p>
        <CookieButton />
      </div>
    </footer>
  );
}
