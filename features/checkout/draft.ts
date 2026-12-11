import { STEP_IDS, emptyCheckout, type Checkout } from "@/features/checkout/models";

const DRAFT_KEY = "dl-checkout-draft";
const DB_NAME = "dl-vault";
const DB_STORE = "keys";
const KEY_ID = "checkout-draft";
const VERSION = 1;

/** O rascunho vale o mesmo que a sessão do site. */
export const DRAFT_MAX_MS = 24 * 60 * 60 * 1000;

/** Campos do cartão nunca entram no rascunho. */
export type CheckoutDraft = {
  checkout: Checkout;
  step: number;
  reached: number;
};

type Sealed = { v: number; iv: string; data: string };

function toBase64(bytes: Uint8Array): string {
  let text = "";
  bytes.forEach((byte) => {
    text += String.fromCharCode(byte);
  });
  return btoa(text);
}

function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let index = 0; index < raw.length; index += 1) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

function text(value: unknown, max = 200): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

function stepOf(value: unknown): number {
  const step = typeof value === "number" && Number.isInteger(value) ? value : 0;
  return Math.min(Math.max(step, 0), STEP_IDS.length - 1);
}

/** Copia só os campos conhecidos. Cartão fica vazio. */
export function sanitizeDraft(value: unknown): CheckoutDraft | null {
  if (!value || typeof value !== "object") return null;
  const data = value as { checkout?: Partial<Record<keyof Checkout, Record<string, unknown>>>; step?: unknown; reached?: unknown };
  const source = data.checkout || {};
  const empty = emptyCheckout();
  const buyer = source.buyer || {};
  const address = source.address || {};
  const reached = stepOf(data.reached);
  return {
    checkout: {
      buyer: {
        name: text(buyer.name),
        email: text(buyer.email),
        phone: text(buyer.phone, 20),
        cpf: text(buyer.cpf, 14),
      },
      address: {
        postalCode: text(address.postalCode, 9),
        street: text(address.street),
        number: text(address.number, 20),
        complement: text(address.complement),
        district: text(address.district),
        city: text(address.city),
        state: text(address.state, 2),
      },
      delivery: { methodId: text(source.delivery?.methodId, 60) },
      payment: { ...empty.payment, method: text(source.payment?.method, 30) },
    },
    step: Math.min(stepOf(data.step), reached),
    reached,
  };
}

export function isEmptyDraft(draft: CheckoutDraft): boolean {
  const { buyer, address } = draft.checkout;
  return ![buyer.name, buyer.email, buyer.phone, buyer.cpf, address.postalCode, address.street, address.number].some(Boolean);
}

/** AES-GCM. `owner` entra como dado autenticado: outra conta não abre o rascunho. */
export async function sealDraft(draft: CheckoutDraft, key: CryptoKey, owner: string, now = Date.now()): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify({ ...sanitizeDraft(draft), saved_at: now }));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(owner) },
    key,
    plain,
  );
  const sealed: Sealed = { v: VERSION, iv: toBase64(iv), data: toBase64(new Uint8Array(cipher)) };
  return JSON.stringify(sealed);
}

/** `null` para texto adulterado, de outra conta, de outra chave ou vencido. */
export async function openDraft(raw: string, key: CryptoKey, owner: string, now = Date.now()): Promise<CheckoutDraft | null> {
  try {
    const sealed = JSON.parse(raw) as Sealed;
    if (sealed?.v !== VERSION || typeof sealed.iv !== "string" || typeof sealed.data !== "string") return null;
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64(sealed.iv), additionalData: new TextEncoder().encode(owner) },
      key,
      fromBase64(sealed.data),
    );
    const data = JSON.parse(new TextDecoder().decode(plain)) as { saved_at?: unknown };
    const savedAt = typeof data.saved_at === "number" ? data.saved_at : 0;
    if (!savedAt || now - savedAt > DRAFT_MAX_MS) return null;
    return sanitizeDraft(data);
  } catch {
    return null;
  }
}

function session(): Storage | null {
  try {
    return typeof window !== "undefined" && window.sessionStorage ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(DB_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function dbRequest<T>(db: IDBDatabase, mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    const request = run(db.transaction(DB_STORE, mode).objectStore(DB_STORE));
    request.onsuccess = () => resolve(request.result as T);
    request.onerror = () => reject(request.error);
  });
}

let keyTask: Promise<CryptoKey | null> | null = null;

/** Chave não exportável no IndexedDB. Sem IndexedDB ou Web Crypto, não há rascunho. */
function draftKey(): Promise<CryptoKey | null> {
  if (keyTask) return keyTask;
  keyTask = (async () => {
    if (typeof indexedDB === "undefined" || !globalThis.crypto?.subtle) return null;
    try {
      const db = await openDb();
      try {
        const found = await dbRequest<CryptoKey | undefined>(db, "readonly", (store) => store.get(KEY_ID));
        if (found) return found;
        const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
        await dbRequest(db, "readwrite", (store) => store.put(key, KEY_ID));
        return key;
      } finally {
        db.close();
      }
    } catch {
      return null;
    }
  })();
  keyTask.then((key) => {
    if (!key) keyTask = null;
  });
  return keyTask;
}

export async function saveDraft(draft: CheckoutDraft, owner: string): Promise<void> {
  const storage = session();
  if (!storage || !owner) return;
  if (isEmptyDraft(draft)) {
    storage.removeItem(DRAFT_KEY);
    return;
  }
  const key = await draftKey();
  if (!key) return;
  try {
    storage.setItem(DRAFT_KEY, await sealDraft(draft, key, owner));
  } catch {
    storage.removeItem(DRAFT_KEY);
  }
}

export async function loadDraft(owner: string): Promise<CheckoutDraft | null> {
  const storage = session();
  const raw = storage?.getItem(DRAFT_KEY);
  if (!storage || !raw || !owner) return null;
  const key = await draftKey();
  if (!key) return null;
  const draft = await openDraft(raw, key, owner);
  if (!draft) storage.removeItem(DRAFT_KEY);
  return draft;
}

export function clearDraft(): void {
  session()?.removeItem(DRAFT_KEY);
}
