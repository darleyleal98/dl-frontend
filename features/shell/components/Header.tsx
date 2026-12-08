"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { SearchPanel } from "@/features/search/components/SearchPanel";
import { Logo } from "@/features/shell/components/Logo";
import { IconAccount, IconBag, IconHeart, IconMenu, IconSearch } from "@/features/shell/components/Icons";
import { getCategories } from "@/features/catalog/queries";
import { useStore } from "@/features/shell/providers";

const houseCategories = getCategories().filter((category) => category.line === "casa");

const links: { href: string; label: string; sub?: boolean }[] = [
  { href: "/house", label: "Casa" },
  ...houseCategories.map((category) => ({
    href: `/category/${category.slug}`,
    label: category.nav,
    sub: true,
  })),
  { href: "/category/vestuario", label: "Vestir" },
  { href: "/about", label: "Sobre" },
  { href: "/account", label: "Conta" },
  { href: "/favorites", label: "Favoritos" },
  { href: "/contact", label: "Contato" },
];

export function Header() {
  const pathname = usePathname();
  const { count, ready } = useStore();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [sub, setSub] = useState(false);
  const subHeld = useRef(false);

  useEffect(() => {
    setMenu(false);
    setSearch(false);
  }, [pathname]);

  useEffect(() => {
    document.body.classList.toggle("lock", menu || search);
    return () => document.body.classList.remove("lock");
  }, [menu, search]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenu(false);
        setSearch(false);
        setSub(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function openSub() {
    if (subHeld.current) return;
    setSub(true);
  }

  function closeSub() {
    subHeld.current = false;
    setSub(false);
  }

  function chooseSub() {
    subHeld.current = true;
    setSub(false);
  }

  function current(href: string) {
    if (href === "/house") return pathname === "/house" || pathname.startsWith("/category/casa");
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
          <Link className="icon-btn only-desk" href="/account" aria-label="Conta">
            <IconAccount />
          </Link>
          <Link className="icon-btn only-desk" href="/favorites" aria-label="Favoritos">
            <IconHeart />
          </Link>
          <Link
            className="icon-btn"
            href="/cart"
            aria-label={ready ? `Sacola, ${count} ${count === 1 ? "item" : "itens"}` : "Sacola"}
          >
            <IconBag />
            {ready && count > 0 ? <span className="bag-count">{count}</span> : null}
          </Link>
        </div>
      </div>

      <nav className="desk-nav" aria-label="Principal">
        <div
          className="nav-item"
          onMouseEnter={openSub}
          onMouseLeave={closeSub}
          onFocus={openSub}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) closeSub();
          }}
        >
          <Link
            href="/house"
            aria-current={current("/house") ? "page" : undefined}
            aria-expanded={sub}
            onClick={chooseSub}
          >
            Casa
          </Link>
          <div className={`nav-sub${sub ? " is-open" : ""}`}>
            {houseCategories.map((category) => (
              <Link
                key={category.slug}
                href={`/category/${category.slug}`}
                onClick={chooseSub}
              >
                {category.nav}
              </Link>
            ))}
          </div>
        </div>
        <Link href="/category/vestuario" aria-current={current("/category/vestuario") ? "page" : undefined}>
          Vestir
        </Link>
        <Link href="/about" aria-current={pathname === "/about" ? "page" : undefined}>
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

      {search ? <SearchPanel /> : null}
    </header>
  );
}
