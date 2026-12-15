/** IPv4 subnet maths. Pure functions, no DOM: tested in tests/subnet.test.mjs. */

export interface Subnet {
  ip: number;
  prefix: number;
  mask: number;
  wildcard: number;
  network: number;
  broadcast: number;
  first: number;
  last: number;
  /** Every address in the block, as a float so /0 doesn't overflow. */
  total: number;
  /** Addresses you can give to hosts (RFC 3021: /31 has two, /32 has one). */
  usable: number;
  kind: string;
}

/** Parse a dotted quad. Rejects leading zeros, which some tools read as octal. */
export function parseIPv4(s: string): number | null {
  const parts = s.trim().split('.');
  if (parts.length !== 4) return null;
  let n = 0;
  for (const p of parts) {
    if (!/^(0|[1-9]\d{0,2})$/.test(p)) return null;
    const v = Number(p);
    if (v > 255) return null;
    n = n * 256 + v;
  }
  return n >>> 0;
}

export const fmtIPv4 = (n: number): string =>
  [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');

export const maskFromPrefix = (p: number): number => (p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);

/** Prefix length of a netmask, or null if its 1-bits aren't contiguous. */
export function prefixFromMask(m: number): number | null {
  for (let p = 0; p <= 32; p++) if (maskFromPrefix(p) === m >>> 0) return p;
  return null;
}

/**
 * Accepts `10.0.0.5/24`, `10.0.0.5/255.255.255.0`, `10.0.0.5 255.255.255.0`
 * or a bare address (treated as /32). Returns an error message on bad input.
 */
export function parseCidr(input: string): { ip: number; prefix: number } | string {
  const s = input.trim();
  if (!s) return 'Type an IPv4 address, like 192.168.1.10/24.';
  const m = s.match(/^([^\s/]+)(?:\s*\/\s*|\s+)?([^\s/]*)$/);
  if (!m) return 'Use the form address/prefix, like 192.168.1.10/24.';
  const ip = parseIPv4(m[1]);
  if (ip === null) return `“${m[1]}” isn't a valid IPv4 address.`;
  const tail = m[2];
  if (!tail) return { ip, prefix: 32 };
  if (/^\d{1,2}$/.test(tail)) {
    const prefix = Number(tail);
    if (prefix > 32) return 'The prefix must be between 0 and 32.';
    return { ip, prefix };
  }
  const mask = parseIPv4(tail);
  if (mask === null) return `“${tail}” isn't a prefix (0–32) or a netmask.`;
  const prefix = prefixFromMask(mask);
  if (prefix === null) return `${tail} isn't a valid netmask: its 1-bits must be contiguous.`;
  return { ip, prefix };
}

const inBlock = (ip: number, base: string, prefix: number): boolean =>
  ((ip & maskFromPrefix(prefix)) >>> 0) === parseIPv4(base);

/** What kind of address this is, for the label next to the result. */
export function addressKind(ip: number): string {
  if (inBlock(ip, '0.0.0.0', 8)) return 'This network (0.0.0.0/8)';
  if (inBlock(ip, '127.0.0.0', 8)) return 'Loopback';
  if (inBlock(ip, '10.0.0.0', 8) || inBlock(ip, '172.16.0.0', 12) || inBlock(ip, '192.168.0.0', 16))
    return 'Private (RFC 1918)';
  if (inBlock(ip, '100.64.0.0', 10)) return 'Carrier-grade NAT (RFC 6598)';
  if (inBlock(ip, '169.254.0.0', 16)) return 'Link-local';
  if (inBlock(ip, '192.0.2.0', 24) || inBlock(ip, '198.51.100.0', 24) || inBlock(ip, '203.0.113.0', 24))
    return 'Documentation (TEST-NET)';
  if (inBlock(ip, '198.18.0.0', 15)) return 'Benchmarking (RFC 2544)';
  if (inBlock(ip, '224.0.0.0', 4)) return 'Multicast';
  if (ip === 0xffffffff) return 'Limited broadcast';
  if (inBlock(ip, '240.0.0.0', 4)) return 'Reserved';
  return 'Public';
}

export function subnet(ip: number, prefix: number): Subnet {
  const mask = maskFromPrefix(prefix);
  const wildcard = ~mask >>> 0;
  const network = (ip & mask) >>> 0;
  const broadcast = (network | wildcard) >>> 0;
  const total = 2 ** (32 - prefix);
  let first = network;
  let last = broadcast;
  let usable = total;
  if (prefix <= 30) {
    first = network + 1;
    last = broadcast - 1;
    usable = total - 2;
  }
  return { ip, prefix, mask, wildcard, network, broadcast, first, last, total, usable, kind: addressKind(ip) };
}

/** 32 bits as four dotted octets of binary. */
export const binary = (n: number): string =>
  [24, 16, 8, 0].map((s) => ((n >>> s) & 255).toString(2).padStart(8, '0')).join('.');

/** Split a block into equal smaller ones. Returns at most `limit` networks. */
export function split(network: number, prefix: number, into: number, limit = 256): { count: number; nets: number[] } {
  if (into < prefix || into > 32) return { count: 0, nets: [] };
  const count = 2 ** (into - prefix);
  const step = 2 ** (32 - into);
  const nets: number[] = [];
  for (let i = 0; i < Math.min(count, limit); i++) nets.push((network + i * step) >>> 0);
  return { count, nets };
}
