function digits(value: string | null | undefined, max: number) {
  return String(value || "").replace(/\D/g, "").slice(0, max);
}

export function maskPostalCode(value: string) {
  const code = digits(value, 8);
  if (code.length <= 5) return code;
  return `${code.slice(0, 5)}-${code.slice(5)}`;
}

export function maskPhone(value: string) {
  const phone = digits(value, 11);
  if (phone.length === 0) return "";
  if (phone.length <= 2) return `(${phone}`;
  if (phone.length <= 6) return `(${phone.slice(0, 2)}) ${phone.slice(2)}`;
  if (phone.length <= 10) return `(${phone.slice(0, 2)}) ${phone.slice(2, 6)}-${phone.slice(6)}`;
  return `(${phone.slice(0, 2)}) ${phone.slice(2, 7)}-${phone.slice(7)}`;
}

export function maskCard(value: string) {
  return digits(value, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function maskExpiry(value: string) {
  const expiry = digits(value, 4);
  if (expiry.length <= 2) return expiry;
  return `${expiry.slice(0, 2)}/${expiry.slice(2)}`;
}

export function maskCode(value: string) {
  return digits(value, 4);
}

export function onlyDigits(value: string | null | undefined) {
  return String(value || "").replace(/\D/g, "");
}
