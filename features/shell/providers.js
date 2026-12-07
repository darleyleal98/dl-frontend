"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { canBuy, getProductById, isOnDemand } from "@/features/catalog/queries";

const StoreContext = createContext(null);
const CART_KEY = "dl-cart";
const FAV_KEY = "dl-favorites";

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function Providers({ children }) {
  const [cart, setCart] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState(null);
  const cartRef = useRef(cart);

  useEffect(() => {
    setCart(read(CART_KEY, []));
    setFavorites(read(FAV_KEY, []));
    setReady(true);
  }, []);

  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);

  useEffect(() => {
    if (ready) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, ready]);

  useEffect(() => {
    if (ready) localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
  }, [favorites, ready]);

  useEffect(() => {
    function onStorage(event) {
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

  function notify(message) {
    setToast({ id: Date.now(), message });
  }

  const api = useMemo(() => {
    function add(productId, variantId, qty = 1) {
      const product = getProductById(productId);
      const variant = product?.variants.find((item) => item.id === variantId);
      if (!product || !variant || !canBuy(variant)) {
        notify("Indisponível.");
        return false;
      }
      const current =
        cartRef.current.find((line) => line.productId === productId && line.variantId === variantId)
          ?.qty || 0;
      const limit = isOnDemand(variant) ? 99 : variant.stock;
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

    function setQty(productId, variantId, qty) {
      const product = getProductById(productId);
      const variant = product?.variants.find((item) => item.id === variantId);
      if (!variant) return;
      const limit = isOnDemand(variant) ? 99 : variant.stock;
      const nextQty = Math.max(1, Math.min(limit, qty));
      if (!isOnDemand(variant) && qty > variant.stock) notify("Quantidade indisponível.");
      setCart((prev) =>
        prev.map((line) =>
          line.productId === productId && line.variantId === variantId
            ? { ...line, qty: nextQty }
            : line
        )
      );
    }

    function remove(productId, variantId) {
      setCart((prev) =>
        prev.filter((line) => !(line.productId === productId && line.variantId === variantId))
      );
    }

    function clearCart() {
      setCart([]);
    }

    function toggleFavorite(productId) {
      const has = favorites.includes(productId);
      setFavorites(
        has ? favorites.filter((id) => id !== productId) : [...favorites, productId]
      );
      notify(has ? "Retirado dos favoritos." : "Guardado nos favoritos.");
    }

    function hasFavorite(productId) {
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
    .filter(Boolean);

  const favoriteProducts = favorites.map((id) => getProductById(id)).filter(Boolean);
  const count = detailed.reduce((sum, line) => sum + line.qty, 0);

  const value = {
    ...api,
    ready,
    cart: detailed,
    count,
    favorites,
    favoriteProducts,
  };

  return (
    <StoreContext.Provider value={value}>
      {children}
      {toast ? (
        <div className="toast" role="status" key={toast.id}>
          {toast.message}
        </div>
      ) : null}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore precisa estar dentro de Providers.");
  return context;
}
