/**
 * Geração offline de UUID v4 (RFC 9562) sem dependências externas.
 * Usa `crypto.getRandomValues` quando disponível (Hermes/Node) e recorre a `Math.random` apenas como fallback.
 */

interface RandomSource {
  getRandomValues(array: Uint8Array): Uint8Array;
}

function resolveRandomSource(): RandomSource | null {
  const candidate = (globalThis as unknown as { crypto?: Partial<RandomSource> }).crypto;
  if (candidate && typeof candidate.getRandomValues === 'function') {
    return candidate as RandomSource;
  }
  return null;
}

function randomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  const source = resolveRandomSource();
  if (source) {
    source.getRandomValues(bytes);
    return bytes;
  }
  for (let index = 0; index < length; index += 1) {
    bytes[index] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function generateUuid(): string {
  const bytes = randomBytes(16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function isValidUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
