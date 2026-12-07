export const STEP_IDS = ["buyer", "address", "delivery", "payment"];

export const STATES = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];

export function emptyCheckout() {
  return {
    buyer: { name: "", email: "", phone: "" },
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
