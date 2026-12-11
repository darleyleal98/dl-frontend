"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isAdminRole } from "@/features/admin/access";
import { ACCOUNT_UPDATED_EVENT, hasSession, loginPath, SESSION_CLEARED_EVENT } from "@/features/account/session";
import { DlDialog } from "@/features/shell/components/DlDialog";
import { SearchPanel } from "@/features/search/components/SearchPanel";
import { Logo } from "@/features/shell/components/Logo";
import { defaultLayout, LAYOUT_EVENT, readLayout, type LayoutLink } from "@/features/shell/layout";
import { IconAccount, IconBag, IconHeart, IconInstagram, IconMail, IconMenu, IconSearch } from "@/features/shell/components/Icons";
import { getCategories } from "@/features/catalog/queries";
import { useStore } from "@/features/shell/providers";
import { useTx } from "@/features/shell/i18n";
import { readAccount } from "@/shared/api/storage";
import { social } from "@/features/shell/social";

const houseCategories = getCategories().filter((category) => category.line === "casa");

export function Header() {
  const tx = useTx();
  const pathname = usePathname();
  const { count, ready } = useStore();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [sub, setSub] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const router = useRouter();
  const opening = defaultLayout();
  const [menuLinks, setMenuLinks] = useState<LayoutLink[]>(opening.menu);
  const [accountLinks, setAccountLinks] = useState<LayoutLink[]>(opening.account);
  const [aboutLinks, setAboutLinks] = useState<LayoutLink[]>(opening.about);
  const subHeld = useRef(false);

  function closeMenu() {
    setMenu(false);
    setSub(false);
  }

  function openMenu() {
    setSearch(false);
    setMenu(true);
  }

  function dismissMenu() {
    closeMenu();
  }

  useEffect(() => {
    setMenu(false);
    setSearch(false);
  }, [pathname]);

  useEffect(() => {
    function sync() {
      const layout = readLayout();
      setMenuLinks(layout.menu);
      setAccountLinks(layout.account);
      setAboutLinks(layout.about);
    }
    sync();
    window.addEventListener(LAYOUT_EVENT, sync);
    return () => window.removeEventListener(LAYOUT_EVENT, sync);
  }, []);

  useEffect(() => {
    function sync() {
      setAdmin(isAdminRole(readAccount()?.role));
      setSignedIn(hasSession());
    }
    sync();
    window.addEventListener(ACCOUNT_UPDATED_EVENT, sync);
    window.addEventListener(SESSION_CLEARED_EVENT, sync);
    return () => {
      window.removeEventListener(ACCOUNT_UPDATED_EVENT, sync);
      window.removeEventListener(SESSION_CLEARED_EVENT, sync);
    };
  }, [pathname]);

  useEffect(() => {
    document.body.classList.toggle("lock", menu || search);
    return () => document.body.classList.remove("lock");
  }, [menu, search]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setSearch(false);
      closeMenu();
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
              if (menu) dismissMenu();
              else openMenu();
            }}
          >
            <IconMenu open={menu} />
            <span className="sr">{menu ? tx("Fechar menu") : tx("Abrir menu")}</span>
          </button>
        </div>
        <Link href="/" className="header-logo" aria-label={tx("Darley Leal, início")}>
          <Logo variant="horizontal" />
        </Link>
        <div className="header-tools">
          <button
            className="icon-btn header-search"
            type="button"
            aria-expanded={search}
            aria-controls="busca"
            onClick={() => {
              setSearch((open) => !open);
              setMenu(false);
            }}
          >
            <IconSearch />
            <span className="sr">{tx("Buscar")}</span>
          </button>
          <Link
            className="icon-btn only-desk"
            href="/account"
            aria-label={tx("Conta")}
            onClick={(event) => {
              if (signedIn) return;
              event.preventDefault();
              setSearch(false);
              closeMenu();
              setSignIn(true);
            }}
          >
            <IconAccount />
          </Link>
          <Link className="icon-btn only-desk" href="/favorites" aria-label={tx("Favoritos")}>
            <IconHeart />
          </Link>
          <Link
            className="icon-btn header-bag"
            href="/cart"
            aria-label={
              ready && count > 0
                ? tx(count === 1 ? "Sacola, {count} item" : "Sacola, {count} itens", { count })
                : tx("Sacola")
            }
          >
            <IconBag />
            {ready && count > 0 ? <span className="bag-count">{count}</span> : null}
          </Link>
        </div>
      </div>

      <nav className="desk-nav" aria-label={tx("Principal")}>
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
            {tx("Casa")}
          </Link>
          <div className={`nav-sub${sub ? " is-open" : ""}`}>
            {houseCategories.map((category) => (
              <Link
                key={category.slug}
                href={`/category/${category.slug}`}
                onClick={chooseSub}
              >
                {tx(category.nav)}
              </Link>
            ))}
          </div>
        </div>
        <Link href="/category/vestuario" aria-current={current("/category/vestuario") ? "page" : undefined}>
          {tx("Vestir")}
        </Link>
        <Link href="/about" aria-current={pathname === "/about" ? "page" : undefined}>
          {tx("Sobre")}
        </Link>
        {admin ? (
          <Link href="/admin" aria-current={pathname === "/admin" ? "page" : undefined}>
            {tx("Administração")}
          </Link>
        ) : null}
      </nav>

      {menu ? (
        <div className="menu-layer">
          <button className="menu-scrim" type="button" aria-label={tx("Fechar menu")} onClick={dismissMenu} />
          <nav id="menu" className="mobile-nav" aria-label={tx("Menu")}>
            <p className="menu-brand">DL.</p>
            <div className="menu-scroll">
              <p className="menu-label is-lead">{tx("Menu")}</p>
              {menuLinks.map((link) => (
                <Link
                  key={link.id}
                  href={link.href}
                  className="menu-link"
                  aria-current={link.id !== "news" && pathname === link.href ? "page" : undefined}
                >
                  {tx(link.label)}
                </Link>
              ))}
              <div className="menu-gap" />
              <p className="menu-label">{tx("Minha conta")}</p>
              {accountLinks.map((link) => (
                <Link
                  key={link.id}
                  href={link.href}
                  className="menu-link"
                  aria-current={
                    link.id === "preferences"
                      ? pathname === "/preferences" || pathname.startsWith("/preferences/")
                        ? "page"
                        : undefined
                      : pathname === link.href
                        ? "page"
                        : undefined
                  }
                >
                  {tx(link.label)}
                </Link>
              ))}
              <div className="menu-gap" />
              <p className="menu-label">{tx("Sobre")}</p>
              {aboutLinks.map((link) => (
                <Link
                  key={link.id}
                  href={link.href}
                  className="menu-link"
                  aria-current={pathname === link.href ? "page" : undefined}
                >
                  {tx(link.label)}
                </Link>
              ))}
              {admin ? (
                <Link href="/admin" className="menu-link" aria-current={pathname === "/admin" ? "page" : undefined}>
                  {tx("Administração")}
                </Link>
              ) : null}
            </div>
            <div className="menu-foot">
              <p className="menu-copy">© {new Date().getFullYear()} Darley Leal</p>
              <div className="menu-icons">
                {social.map((item) => (
                  <a key={item.id} className="icon-btn" href={item.href} aria-label={item.label} target="_blank" rel="noreferrer">
                    <IconInstagram />
                  </a>
                ))}
                <Link className="icon-btn" href="/contact" aria-label={tx("E-mail")}>
                  <IconMail />
                </Link>
              </div>
            </div>
          </nav>
        </div>
      ) : null}

      {search ? <SearchPanel /> : null}
      {signIn ? (
        <DlDialog
          title="Entre na sua conta"
          message="Entre para ver as peças, a sacola e os favoritos."
          confirmLabel="Entrar"
          dismissLabel="Agora não"
          onConfirm={() => {
            setSignIn(false);
            router.push(loginPath(pathname || "/"));
          }}
          onDismiss={() => setSignIn(false)}
        />
      ) : null}
    </header>
  );
}
