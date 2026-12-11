import { beforeEach, describe, expect, it } from "vitest";
import {
  DRAFT_MAX_MS,
  loadDraft,
  openDraft,
  saveDraft,
  sealDraft,
  type CheckoutDraft,
} from "@/features/checkout/draft";
import { emptyCheckout } from "@/features/checkout/models";
import { sessionStore } from "./setup";

function key() {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

function draft(): CheckoutDraft {
  const checkout = emptyCheckout();
  checkout.buyer = { name: "Ana Souza", email: "ana@example.com", phone: "(11) 98765-4321", cpf: "529.982.247-25" };
  checkout.address = { ...checkout.address, postalCode: "01310-100", street: "Avenida Paulista", number: "10" };
  checkout.delivery = { methodId: "pac" };
  checkout.payment = { method: "pix", cardNumber: "4111111111111111", holder: "ANA", expiry: "12/30", code: "123" };
  return { checkout, step: 2, reached: 2 };
}

beforeEach(() => sessionStore.clear());

describe("rascunho do checkout", () => {
  it("cifra os dados e devolve os mesmos campos depois do F5", async () => {
    const secret = await key();
    const sealed = await sealDraft(draft(), secret, "user-1");
    expect(sealed).not.toContain("Ana");
    expect(sealed).not.toContain("529");
    expect(sealed).not.toContain("Paulista");
    const opened = await openDraft(sealed, secret, "user-1");
    expect(opened?.checkout.buyer.cpf).toBe("529.982.247-25");
    expect(opened?.checkout.address.street).toBe("Avenida Paulista");
    expect(opened?.checkout.delivery.methodId).toBe("pac");
    expect(opened?.step).toBe(2);
  });

  it("não guarda dado de cartão", async () => {
    const secret = await key();
    const opened = await openDraft(await sealDraft(draft(), secret, "user-1"), secret, "user-1");
    expect(opened?.checkout.payment).toEqual({ method: "pix", cardNumber: "", holder: "", expiry: "", code: "" });
  });

  it("recusa outra conta, texto adulterado, outra chave e rascunho vencido", async () => {
    const secret = await key();
    const sealed = await sealDraft(draft(), secret, "user-1", 1_000);
    expect(await openDraft(sealed, secret, "user-2", 1_000)).toBeNull();
    const parsed = JSON.parse(sealed);
    const tampered = JSON.stringify({ ...parsed, data: parsed.data.replace(/^./, (c: string) => (c === "A" ? "B" : "A")) });
    expect(await openDraft(tampered, secret, "user-1", 1_000)).toBeNull();
    expect(await openDraft(sealed, await key(), "user-1", 1_000)).toBeNull();
    expect(await openDraft(sealed, secret, "user-1", 1_000 + DRAFT_MAX_MS + 1)).toBeNull();
  });

  it("limita a etapa à última alcançada", async () => {
    const secret = await key();
    const opened = await openDraft(await sealDraft({ ...draft(), step: 3, reached: 1 }, secret, "u"), secret, "u");
    expect(opened?.step).toBe(1);
  });

  it("sem IndexedDB não grava nada em texto aberto", async () => {
    await saveDraft(draft(), "user-1");
    expect(sessionStore.getItem("dl-checkout-draft")).toBeNull();
    expect(await loadDraft("user-1")).toBeNull();
  });
});
