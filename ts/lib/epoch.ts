/** Unix time parsing and formatting. Pure, tested in tests/epoch.test.mjs. */

export interface Parsed {
  ms: number;
  /** How the input was read, shown to the user. */
  read: string;
}

/**
 * Read a timestamp: epoch seconds, milliseconds, microseconds or nanoseconds
 * (picked by digit count, as most log tooling does), or a date string.
 */
export function parseTime(input: string): Parsed | string {
  const s = input.trim();
  if (!s) return 'Type a Unix timestamp or a date.';
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    const digits = s.replace(/^-/, '').split('.')[0].length;
    const n = Number(s);
    if (digits <= 11) return { ms: n * 1000, read: 'seconds' };
    if (digits <= 14) return { ms: n, read: 'milliseconds' };
    if (digits <= 17) return { ms: n / 1000, read: 'microseconds' };
    if (digits <= 20) return { ms: n / 1e6, read: 'nanoseconds' };
    return 'That number is too long to be a timestamp.';
  }
  // Accept "2026-12-16 07:52:00" (space instead of T) as local time.
  const iso = s.replace(/^(\d{4}-\d{2}-\d{2}) (\d)/, '$1T$2');
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return `Couldn't read “${s}” as a date. Try 2026-12-16T07:52:00Z or a number.`;
  const hasZone = /(Z|[+-]\d{2}:?\d{2}|GMT|UTC)$/i.test(s);
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(s);
  return { ms, read: dateOnly ? 'a date (midnight UTC)' : hasZone ? 'a date with a time zone' : 'a date in your local time' };
}

export const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

/** ISO 8601 in UTC, keeping milliseconds only when there are some. */
export function isoUtc(ms: number): string {
  const s = new Date(ms).toISOString();
  return ms % 1000 === 0 ? s.replace('.000Z', 'Z') : s;
}

/** ISO 8601 with the local offset, e.g. 2026-12-16T07:52:00+09:30. */
export function isoLocal(ms: number): string {
  const d = new Date(ms);
  const off = -d.getTimezoneOffset();
  const sign = off >= 0 ? '+' : '-';
  const a = Math.abs(off);
  const frac = ms % 1000 ? `.${pad(d.getMilliseconds(), 3)}` : '';
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}${frac}` +
    `${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`
  );
}

/** "3 days ago", "in 2 hours". */
export function relative(ms: number, now: number): string {
  const diff = (ms - now) / 1000;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['year', 31_557_600],
    ['month', 2_629_800],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, secs] of steps) if (abs >= secs) return rtf.format(Math.round(diff / secs), unit);
  return abs < 5 ? 'now' : rtf.format(Math.round(diff), 'second');
}
