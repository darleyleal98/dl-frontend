import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getCategories } from "@/lib/catalog";

export function Footer() {
  const categories = getCategories();
  return (
    <footer className="site-footer">
      <Link href="/" aria-label="Darley Leal, início">
        <Logo variant="principal" />
      </Link>
      <span className="filete" />
      <nav className="footer-nav" aria-label="Institucional">
        <Link href="/casa">Casa</Link>
        <Link href="/categoria/vestuario">Vestuário</Link>
        <Link href="/sobre">Sobre</Link>
        <Link href="/contato">Contato</Link>
        <Link href="/conta">Conta</Link>
        <Link href="/favoritos">Favoritos</Link>
        <Link href="/carrinho">Sacola</Link>
      </nav>
      <nav className="footer-links" aria-label="Categorias">
        {categories.map((category) => (
          <Link key={category.slug} href={`/categoria/${category.slug}`}>
            {category.nav}
          </Link>
        ))}
      </nav>
      <nav className="footer-links" aria-label="Informações">
        <Link href="/politicas#entregas">Entregas</Link>
        <Link href="/politicas#trocas">Trocas</Link>
        <Link href="/politicas#privacidade">Privacidade</Link>
        <Link href="/politicas#pagamento">Pagamento</Link>
      </nav>
      <p className="fine">Contato, telefone e redes serão definidos pela marca.</p>
      <p className="fine">
        Catálogo, preços e textos são demonstrativos. Não representam oferta comercial.
      </p>
    </footer>
  );
}
