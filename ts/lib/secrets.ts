/**
 * Passwords and UUIDs. Randomness comes in as a function so tests can feed
 * fixed bytes; the page passes crypto.getRandomValues. Tested in
 * tests/secrets.test.mjs.
 */

export type RandomFill = (buf: Uint8Array) => Uint8Array;

export const SETS = {
  lower: 'abcdefghijklmnopqrstuvwxyz',
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  digits: '0123456789',
  symbols: '!#$%&()*+,-./:;<=>?@[]^_{|}~',
} as const;

export type SetName = keyof typeof SETS;

/** Characters that are easy to misread: 0/O/o, 1/l/I/|, and quote-like marks. */
export const AMBIGUOUS = '0Oo1lI|`\'"';

/** Uniform integer in [0, n) with rejection sampling, so there's no modulo bias. */
export function randomInt(n: number, fill: RandomFill): number {
  if (n <= 0 || n > 2 ** 32) throw new Error('range out of bounds');
  const limit = Math.floor(2 ** 32 / n) * n;
  const buf = new Uint8Array(4);
  for (;;) {
    fill(buf);
    const v = ((buf[0] << 24) | (buf[1] << 16) | (buf[2] << 8) | buf[3]) >>> 0;
    if (v < limit) return v % n;
  }
}

export function pool(sets: SetName[], noAmbiguous: boolean): string[] {
  return sets.map((s) => [...SETS[s]].filter((c) => !noAmbiguous || !AMBIGUOUS.includes(c)).join('')).filter(Boolean);
}

/**
 * A password of `length` characters drawn from the chosen sets, with at
 * least one character from each set (when length allows).
 */
export function password(length: number, groups: string[], fill: RandomFill): string {
  const all = groups.join('');
  if (!all) return '';
  const chars: string[] = [];
  if (length >= groups.length) for (const g of groups) chars.push(g[randomInt(g.length, fill)]);
  while (chars.length < length) chars.push(all[randomInt(all.length, fill)]);
  // Fisher–Yates, so the guaranteed characters aren't always at the front.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, fill);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/** Bits of entropy for `length` characters from a pool of `size`. */
export const entropyBits = (length: number, size: number): number => (size > 1 ? length * Math.log2(size) : 0);

export function strength(bits: number): { label: string; level: 0 | 1 | 2 | 3 } {
  if (bits < 50) return { label: 'Weak', level: 0 };
  if (bits < 75) return { label: 'Fair', level: 1 };
  if (bits < 100) return { label: 'Strong', level: 2 };
  return { label: 'Very strong', level: 3 };
}

const hex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const dashed = (h: string): string => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;

export function uuidV4(fill: RandomFill): string {
  const b = fill(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  return dashed(hex(b));
}

/** RFC 9562 version 7: 48-bit Unix milliseconds, then random bits. Sorts by time. */
export function uuidV7(ms: number, fill: RandomFill): string {
  const b = fill(new Uint8Array(16));
  let t = Math.floor(ms);
  for (let i = 5; i >= 0; i--) {
    b[i] = t % 256;
    t = Math.floor(t / 256);
  }
  b[6] = (b[6] & 0x0f) | 0x70;
  b[8] = (b[8] & 0x3f) | 0x80;
  return dashed(hex(b));
}

export interface UuidInfo {
  version: number;
  variant: string;
  /** For v1, v6 and v7: when it was made. */
  ms?: number;
  note: string;
}

/** Work out what a UUID is. Returns an error message if it isn't one. */
export function inspectUuid(input: string): UuidInfo | string {
  const s = input.trim().replace(/^urn:uuid:/i, '').replace(/^\{|\}$/g, '');
  const h = s.replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(h) || (s.includes('-') && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)))
    return 'That isn’t a UUID: it should be 32 hex digits, usually as 8-4-4-4-12.';
  if (/^0+$/.test(h)) return { version: 0, variant: '—', note: 'The nil UUID: all zeros, used to mean “no value”.' };
  if (/^f+$/.test(h)) return { version: 15, variant: '—', note: 'The max UUID: all ones (RFC 9562).' };
  const version = parseInt(h[12], 16);
  const v = parseInt(h[16], 16);
  const variant = v < 8 ? 'NCS (legacy)' : v < 12 ? 'RFC 9562' : v < 14 ? 'Microsoft (legacy)' : 'Reserved';
  const notes: Record<number, string> = {
    1: 'Version 1: time plus the MAC address of the machine that made it.',
    2: 'Version 2: DCE security, rarely seen.',
    3: 'Version 3: an MD5 hash of a namespace and a name, so the same input always gives the same UUID.',
    4: 'Version 4: random. 122 random bits.',
    5: 'Version 5: a SHA-1 hash of a namespace and a name, so the same input always gives the same UUID.',
    6: 'Version 6: version 1 reordered so it sorts by time.',
    7: 'Version 7: Unix milliseconds then random bits, so it sorts by creation time.',
    8: 'Version 8: a custom layout defined by whoever made it.',
  };
  const info: UuidInfo = { version, variant, note: notes[version] ?? `Version ${version} isn't defined.` };
  if (variant !== 'RFC 9562') info.note = `This doesn't use the standard variant, so the version digit may not mean anything.`;
  else if (version === 7) info.ms = parseInt(h.slice(0, 12), 16);
  else if (version === 1 || version === 6) {
    // 60-bit count of 100 ns intervals since 1582-10-15
    const th = version === 1 ? h.slice(13, 16) + h.slice(8, 12) + h.slice(0, 8) : h.slice(0, 12) + h.slice(13, 16);
    const ticks = BigInt('0x' + th);
    info.ms = Number(ticks / 10000n - 12219292800000n);
  }
  return info;
}
