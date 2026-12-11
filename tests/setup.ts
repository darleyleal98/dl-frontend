const memory = new Map<string, string>();

const memoryStorage = {
  getItem(key: string) {
    return memory.has(key) ? memory.get(key)! : null;
  },
  setItem(key: string, value: string) {
    memory.set(key, String(value));
  },
  removeItem(key: string) {
    memory.delete(key);
  },
  clear() {
    memory.clear();
  },
  key() {
    return null;
  },
  get length() {
    return memory.size;
  },
};

const sessionMemory = new Map<string, string>();

export const sessionStore = {
  getItem(key: string) {
    return sessionMemory.has(key) ? sessionMemory.get(key)! : null;
  },
  setItem(key: string, value: string) {
    sessionMemory.set(key, String(value));
  },
  removeItem(key: string) {
    sessionMemory.delete(key);
  },
  clear() {
    sessionMemory.clear();
  },
};

const documentElement = {
  lang: "pt-BR",
  dataset: {} as Record<string, string>,
};

Object.defineProperty(globalThis, "localStorage", { value: memoryStorage, configurable: true });
Object.defineProperty(globalThis, "navigator", { value: { onLine: true }, configurable: true, writable: true });
Object.defineProperty(globalThis, "document", {
  value: {
    documentElement,
    querySelector() {
      return { setAttribute() {} };
    },
  },
  configurable: true,
});
Object.defineProperty(globalThis, "window", {
  value: {
    localStorage: memoryStorage,
    sessionStorage: sessionStore,
    document: globalThis.document,
    dispatchEvent() {
      return true;
    },
    addEventListener() {},
    removeEventListener() {},
    location: { pathname: "/", search: "" },
  },
  configurable: true,
});

export function setOnline(value: boolean) {
  Object.defineProperty(navigator, "onLine", { value, configurable: true });
}

import { categories as brandCategories, products as brandProducts } from "@/features/catalog/data";
import { setCatalogState } from "@/features/catalog/queries";

/** Os testes usam o catálogo da marca no lugar do catálogo da API. */
setCatalogState({ status: "ready", owner: "test", categories: brandCategories, products: brandProducts });
