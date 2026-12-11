// Генерація ідентифікаторів UUID версії 4 (docs/DATA_MODEL.md: «Ідентифікатори — рядки UUID»).
//
// crypto.randomUUID() браузер дає лише в безпечному контексті (HTTPS або localhost).
// Якщо застосунок відкрито через HTTP за мережевою IP-адресою, функції немає,
// тож UUID складається з crypto.getRandomValues(), доступної в будь-якому контексті.

type UuidCrypto = Pick<Crypto, "getRandomValues"> & { randomUUID?: () => string };

/** UUID v4 з 16 випадкових байтів: позначки версії 4 та варіанта RFC 4122. */
export function uuidFromRandomBytes(source: Pick<Crypto, "getRandomValues">): string {
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Новий UUID v4: crypto.randomUUID(), а поза безпечним контекстом — crypto.getRandomValues(). */
export function createUuid(source: UuidCrypto = globalThis.crypto): string {
  if (typeof source.randomUUID === "function") {
    return source.randomUUID();
  }
  return uuidFromRandomBytes(source);
}
