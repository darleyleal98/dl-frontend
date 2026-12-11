"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { canBuy, catalogSettled, getProductById, isOnDemand, type CatalogStatus } from "@/features/catalog/queries";
import { loadCatalog, resetCatalog } from "@/features/catalog/remote";
import { useCatalog } from "@/features/catalog/useCatalog";
import { ACCOUNT_UPDATED_EVENT, SESSION_CLEARED_EVENT } from "@/features/account/session";
import { LanguageProvider, TitleSync, Tx } from "@/features/shell/i18n";
import type { CartLine, DetailedLine, Product } from "@/features/catalog/types";

type StoreValue = {
  ready: boolean;
  catalog: CatalogStatus;
  cart: DetailedLine[];
  count: number;
  favorites: string[];
  favoriteProducts: Product[];
  add: (productId: string, variantId: string, qty?: number) => boolean;
  setQty: (productId: string, variantId: string, qty: number) => void;
  remove: (productId: string, variantId: string) => void;
  clearCart: () => void;
  toggleFavorite: (productId: string) => void;
  hasFavorite: (productId: string) => boolean;
  notify: (message: string) => void;
};

const StoreContext = createContext<StoreValue | null>(null);
const CART_KEY = "dl-cart";
const FAV_KEY = "dl-favorites";

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function Providers({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const cartRef = useRef(cart);
  const catalog = useCatalog();
  const ready = loaded && catalogSettled(catalog.status);

  useEffect(() => {
    setCart(read(CART_KEY, []));
    setFavorites(read(FAV_KEY, []));
    setLoaded(true);
  }, []);

  useEffect(() => {
    const load = () => void loadCatalog();
    load();
    window.addEventListener(ACCOUNT_UPDATED_EVENT, load);
    window.addEventListener(SESSION_CLEARED_EVENT, resetCatalog);
    return () => {
      window.removeEventListener(ACCOUNT_UPDATED_EVENT, load);
      window.removeEventListener(SESSION_CLEARED_EVENT, resetCatalog);
    };
  }, []);

  useEffect(() => {
    if (!loaded || catalog.status !== "ready") return;
    setCart((prev) => {
      const next = prev.filter((line) =>
        getProductById(line.productId)?.variants.some((variant) => variant.id === line.variantId),
      );
      return next.length === prev.length ? prev : next;
    });
    setFavorites((prev) => {
      const next = prev.filter((id) => getProductById(id));
      return next.length === prev.length ? prev : next;
    });
  }, [loaded, catalog]);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    if (loaded) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, loaded]);

  useEffect(() => {
    if (loaded) localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
  }, [favorites, loaded]);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key === CART_KEY && event.newValue) setCart(JSON.parse(event.newValue));
      if (event.key === FAV_KEY && event.newValue) setFavorites(JSON.parse(event.newValue));
    }
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(timer);
  }, [toast]);

  function notify(message: string) {
    setToast({ id: Date.now(), message });
  }

  const api = useMemo(() => {
    function add(productId: string, variantId: string, qty = 1) {
      const product = getProductById(productId);
      const variant = product?.variants.find((item) => item.id === variantId);
      if (!product || !variant || !canBuy(variant)) {
        notify("Indisponível.");
        return false;
      }
      const current =
        cartRef.current.find((line) => line.productId === productId && line.variantId === variantId)
          ?.qty || 0;
      const limit = isOnDemand(variant) ? 99 : variant.stock ?? 0;
      if (current >= limit) {
        notify("Quantidade indisponível.");
        return false;
      }
      const nextQty = Math.min(limit, current + qty);
      setCart((prev) => {
        const index = prev.findIndex(
          (line) => line.productId === productId && line.variantId === variantId
        );
        if (index === -1) return [...prev, { productId, variantId, qty: nextQty }];
        const copy = [...prev];
        copy[index] = { ...copy[index], qty: nextQty };
        return copy;
      });
      notify(nextQty < current + qty ? "Quantidade ajustada ao disponível." : "Adicionado à sacola.");
      return true;
    }

    function setQty(productId: string, variantId: string, qty: number) {
      const product = getProductById(productId);
      const variant = product?.variants.find((item) => item.id === variantId);
      if (!variant) return;
      const limit = isOnDemand(variant) ? 99 : variant.stock ?? 0;
      const nextQty = Math.max(1, Math.min(limit, qty));
      if (!isOnDemand(variant) && qty > (variant.stock ?? 0)) notify("Quantidade indisponível.");
      setCart((prev) =>
        prev.map((line) =>
          line.productId === productId && line.variantId === variantId
            ? { ...line, qty: nextQty }
            : line
        )
      );
    }

    function remove(productId: string, variantId: string) {
      setCart((prev) =>
        prev.filter((line) => !(line.productId === productId && line.variantId === variantId))
      );
    }

    function clearCart() {
      setCart([]);
    }

    function toggleFavorite(productId: string) {
      const has = favorites.includes(productId);
      setFavorites(
        has ? favorites.filter((id) => id !== productId) : [...favorites, productId]
      );
      notify(has ? "Retirado dos favoritos." : "Guardado nos favoritos.");
    }

    function hasFavorite(productId: string) {
      return favorites.includes(productId);
    }

    return { add, setQty, remove, clearCart, toggleFavorite, hasFavorite, notify };
  }, [favorites]);

  const detailed = cart
    .map((line) => {
      const product = getProductById(line.productId);
      const variant = product?.variants.find((item) => item.id === line.variantId);
      if (!product || !variant) return null;
      return { ...line, product, variant, lineTotal: variant.price * line.qty };
    })
    .filter((line): line is DetailedLine => line !== null);

  const favoriteProducts = favorites
    .map((id) => getProductById(id))
    .filter((product): product is Product => Boolean(product));
  const count = detailed.reduce((sum, line) => sum + line.qty, 0);

  const value = {
    ...api,
    ready,
    catalog: catalog.status,
    cart: detailed,
    count,
    favorites,
    favoriteProducts,
  };

  return (
    <LanguageProvider>
      <TitleSync />
      <StoreContext.Provider value={value}>
        {children}
        {catalog.status === "error" ? (
          <div className="catalog-error" role="alert">
            <Tx>Não foi possível carregar as peças.</Tx>
            <button type="button" className="text-btn" onClick={() => void loadCatalog(true)}>
              <Tx>Tentar de novo</Tx>
            </button>
          </div>
        ) : null}
        {toast ? (
          <div className="toast" role="status" key={toast.id}>
            <Tx>{toast.message}</Tx>
          </div>
        ) : null}
      </StoreContext.Provider>
    </LanguageProvider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore precisa estar dentro de Providers.");
  return context;
}
