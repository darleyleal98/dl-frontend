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
