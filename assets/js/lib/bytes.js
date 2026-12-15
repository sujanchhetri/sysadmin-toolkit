/** Byte sizes in decimal (SI) and binary (IEC) units. Pure, tested in tests/bytes.test.mjs. */
export const SI = ['B', 'kB', 'MB', 'GB', 'TB', 'PB', 'EB'];
export const IEC = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB'];
const UNITS = {};
SI.forEach((u, i) => (UNITS[u.toLowerCase()] = 1000 ** i));
IEC.forEach((u, i) => (UNITS[u.toLowerCase()] = 1024 ** i));
// Shorthands people type: "10G", "512M", "4K" mean binary in ls -h, df -h and du -h.
['', 'k', 'm', 'g', 't', 'p', 'e'].forEach((p, i) => {
    if (p)
        UNITS[p] = 1024 ** i;
});
UNITS['bytes'] = UNITS['byte'] = 1;
/**
 * Parse "1.5 GB", "750MiB", "10G" or a plain number of bytes.
 * Bare letters (K, M, G…) are binary, as in `ls -h`; "kB"/"KB", "MB" are decimal.
 * Bits are accepted too: "100 Mbit", "1Gb" (lowercase b = bits).
 */
export function parseSize(input) {
    const s = input.trim().replace(/,/g, '');
    if (!s)
        return 'Type a size, like 1.5 GB or 750 MiB.';
    const m = s.match(/^(\d+(?:\.\d+)?|\.\d+)(?:e(\d+))?\s*([a-zA-Z]*)$/);
    if (!m)
        return `“${input.trim()}” isn't a size. Try 1.5 GB, 750 MiB or 10G.`;
    const n = Number(m[1]) * (m[2] ? 10 ** Number(m[2]) : 1);
    const unit = m[3];
    // bits: Kb, Mb, Gbit, Mbps…
    const bit = unit.match(/^([kKmMgGtTpP]?)(?:b|bit|bits|bps)$/);
    if (bit && unit !== 'B') {
        const p = bit[1].toLowerCase();
        const scale = p ? 1000 ** ('kmgtp'.indexOf(p) + 1) : 1;
        return (n * scale) / 8;
    }
    const key = unit.toLowerCase();
    if (unit === '')
        return n;
    // "KB" is often meant as 1000 by vendors and 1024 by Windows; we take the SI reading.
    const scale = UNITS[key];
    if (scale === undefined)
        return `Unknown unit “${unit}”. Use B, kB, MB, GB, TB, KiB, MiB, GiB, TiB or bits like Mbit.`;
    return n * scale;
}
/** A number with up to `max` decimals and no trailing zeros. */
export function trim(n, max = 3) {
    if (!isFinite(n))
        return '∞';
    if (n !== 0 && Math.abs(n) < 10 ** -max)
        return n.toExponential(2);
    return n.toLocaleString('en-US', { maximumFractionDigits: max });
}
/** The largest unit that keeps the number ≥ 1. */
export function human(bytes, binary) {
    const units = binary ? IEC : SI;
    const base = binary ? 1024 : 1000;
    let i = 0;
    let v = bytes;
    while (Math.abs(v) >= base && i < units.length - 1) {
        v /= base;
        i++;
    }
    return `${trim(v, 2)} ${units[i]}`;
}
/** Seconds to move `bytes` over a link of `bitsPerSecond`, as "1 h 4 min". */
export function transferTime(bytes, bitsPerSecond) {
    const s = (bytes * 8) / bitsPerSecond;
    if (s < 1)
        return s < 0.001 ? '< 1 ms' : `${Math.round(s * 1000)} ms`;
    if (s < 60)
        return `${trim(s, 1)} s`;
    const parts = [];
    let r = Math.round(s);
    for (const [u, n] of [['d', 86400], ['h', 3600], ['min', 60], ['s', 1]]) {
        if (r >= n) {
            parts.push(`${Math.floor(r / n)} ${u}`);
            r %= n;
        }
        if (parts.length === 2)
            break;
    }
    return parts.join(' ');
}
