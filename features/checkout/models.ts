export const STEP_IDS = ["buyer", "address", "delivery", "payment"] as const;

export type StepId = (typeof STEP_IDS)[number];

/** `cpf` só é pedido quando a cobrança é feita pela API. */
export type Buyer = { name: string; email: string; phone: string; cpf?: string };

export type Address = {
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
};

export type Delivery = { methodId: string };

export type Payment = {
  method: string;
  cardNumber: string;
  holder: string;
  expiry: string;
  code: string;
};

export type Checkout = {
  buyer: Buyer;
  address: Address;
  delivery: Delivery;
  payment: Payment;
};

export const STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

export function emptyCheckout(): Checkout {
  return {
    buyer: { name: "", email: "", phone: "", cpf: "" },
    address: {
      postalCode: "",
      street: "",
      number: "",
      complement: "",
      district: "",
      city: "",
      state: "",
    },
    delivery: { methodId: "" },
    payment: { method: "", cardNumber: "", holder: "", expiry: "", code: "" },
  };
}
