"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";
import { IconAccount, IconBag, IconHeart, IconMenu, IconSearch } from "@/components/Icons";
import { useStore } from "@/components/Providers";
import { searchProducts } from "@/lib/catalog";

const links = [
  { href: "/casa", label: "Casa" },
  { href: "/categoria/casa-fragrancias", label: "Fragrâncias", sub: true },
  { href: "/categoria/casa-decoracao", label: "Objetos", sub: true },
  { href: "/categoria/vestuario", label: "Vestuário" },
  { href: "/sobre", label: "Sobre" },
  { href: "/conta", label: "Conta" },
  { href: "/favoritos", label: "Favoritos" },
  { href: "/contato", label: "Contato" },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { count, ready } = useStore();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [term, setTerm] = useState("");

  useEffect(() => {
    setMenu(false);
    setSearch(false);
  }, [pathname]);

  useEffect(() => {
    document.body.classList.toggle("lock", menu || search);
    return () => document.body.classList.remove("lock");
  }, [menu, search]);

  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") {
        setMenu(false);
        setSearch(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const results = term.trim() ? searchProducts(term).slice(0, 6) : [];

  function submitSearch(event) {
    event.preventDefault();
    const query = term.trim();
    if (!query) return;
    setSearch(false);
    router.push(`/busca?q=${encodeURIComponent(query)}`);
  }

  function current(href) {
    if (href === "/casa") return pathname === "/casa" || pathname.startsWith("/categoria/casa");
    return pathname === href;
  }

  return (
    <header className="site-header">
      <div className="header-top">
        <div className="header-start">
          <button
            className="icon-btn menu-toggle"
            type="button"
            aria-expanded={menu}
            aria-controls="menu"
            onClick={() => {
              setMenu((open) => !open);
              setSearch(false);
            }}
          >
            <IconMenu open={menu} />
            <span className="sr">{menu ? "Fechar menu" : "Abrir menu"}</span>
          </button>
        </div>
        <Link href="/" className="header-logo" aria-label="Darley Leal, início">
          <Logo variant="horizontal" />
        </Link>
        <div className="header-tools">
          <button
            className="icon-btn"
            type="button"
            aria-expanded={search}
            aria-controls="busca"
            onClick={() => {
              setSearch((open) => !open);
              setMenu(false);
            }}
          >
            <IconSearch />
            <span className="sr">Buscar</span>
          </button>
          <Link className="icon-btn only-desk" href="/conta" aria-label="Conta">
            <IconAccount />
          </Link>
          <Link className="icon-btn only-desk" href="/favoritos" aria-label="Favoritos">
            <IconHeart />
          </Link>
          <Link
            className="icon-btn"
            href="/carrinho"
            aria-label={ready ? `Sacola, ${count} ${count === 1 ? "item" : "itens"}` : "Sacola"}
          >
            <IconBag />
            {ready && count > 0 ? <span className="bag-count">{count}</span> : null}
          </Link>
        </div>
      </div>

      <nav className="desk-nav" aria-label="Principal">
        <div className="nav-item">
          <Link href="/casa" aria-current={current("/casa") ? "page" : undefined}>
            Casa
          </Link>
          <div className="nav-sub">
            <Link href="/categoria/casa-fragrancias">Fragrâncias</Link>
            <Link href="/categoria/casa-decoracao">Objetos</Link>
          </div>
        </div>
        <Link href="/categoria/vestuario" aria-current={current("/categoria/vestuario") ? "page" : undefined}>
          Vestuário
        </Link>
        <Link href="/sobre" aria-current={pathname === "/sobre" ? "page" : undefined}>
          Sobre
        </Link>
      </nav>

      {menu ? (
        <nav id="menu" className="mobile-nav" aria-label="Menu">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className={link.sub ? "mobile-sub" : undefined}>
              {link.label}
            </Link>
          ))}
        </nav>
      ) : null}

      {search ? (
        <div id="busca" className="search-overlay" role="dialog" aria-label="Busca">
          <form className="search-form" onSubmit={submitSearch}>
            <label className="field">
              <span>Nome ou categoria</span>
              <input
                autoFocus
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Vela, linho, casa"
              />
            </label>
            <button className="btn" type="submit">
              Buscar
            </button>
          </form>
          {term.trim() && results.length === 0 ? <p className="empty">Nenhuma peça encontrada.</p> : null}
          {results.length > 0 ? (
            <ul className="suggest">
              {results.map((product) => (
                <li key={product.id}>
                  <Link href={`/produto/${product.slug}`}>
                    <img src={product.images[0].src} alt="" />
                    <span>
                      <span className="suggest-name">{product.name}</span>
                      <span className="suggest-meta">{product.descriptor}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
