/**
 * Unix permission modes as numbers (0–0o7777). Pure functions, no DOM:
 * tested in tests/chmod.test.mjs.
 */
export const SETUID = 0o4000;
export const SETGID = 0o2000;
export const STICKY = 0o1000;
/** Three or four octal digits; four only when a special bit is set. */
export function toOctal(mode) {
    const s = (mode & 0o7777).toString(8);
    return mode & 0o7000 ? s.padStart(4, '0') : s.padStart(3, '0');
}
export function fromOctal(s) {
    const t = s.trim();
    if (!/^[0-7]{1,4}$/.test(t))
        return null;
    return parseInt(t, 8);
}
/** The nine characters `ls -l` shows, with s/S and t/T for the special bits. */
export function toSymbolic(mode) {
    const tri = (bits, special, ch) => {
        const r = bits & 4 ? 'r' : '-';
        const w = bits & 2 ? 'w' : '-';
        const x = bits & 1;
        const last = special ? (x ? ch : ch.toUpperCase()) : x ? 'x' : '-';
        return r + w + last;
    };
    return (tri((mode >> 6) & 7, !!(mode & SETUID), 's') +
        tri((mode >> 3) & 7, !!(mode & SETGID), 's') +
        tri(mode & 7, !!(mode & STICKY), 't'));
}
/** The explicit symbolic form chmod accepts, e.g. `u=rwx,g=rx,o=rx`. */
export function toAssign(mode) {
    const part = (who, bits, extra) => {
        const p = (bits & 4 ? 'r' : '') + (bits & 2 ? 'w' : '') + (bits & 1 ? 'x' : '') + extra;
        return `${who}=${p}`;
    };
    return [
        part('u', (mode >> 6) & 7, mode & SETUID ? 's' : ''),
        part('g', (mode >> 3) & 7, mode & SETGID ? 's' : ''),
        part('o', mode & 7, mode & STICKY ? 't' : ''),
    ].join(',');
}
/** Parse `rwxr-xr-x` (or `-rwxr-xr-x` / `drwxr-xr-x` straight from `ls -l`). */
export function fromSymbolic(s) {
    let t = s.trim();
    if (t.length === 11 && /[.+@]$/.test(t))
        t = t.slice(0, 10); // ACL / SELinux marker
    if (t.length === 10)
        t = t.slice(1);
    if (!/^[r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-]$/.test(t))
        return null;
    let mode = 0;
    const bits = [0o400, 0o200, 0o100, 0o40, 0o20, 0o10, 0o4, 0o2, 0o1];
    for (let i = 0; i < 9; i++) {
        const c = t[i];
        if (c === 'r' || c === 'w' || c === 'x' || c === 's' || c === 't')
            mode |= bits[i];
    }
    if (/[sS]/.test(t[2]))
        mode |= SETUID;
    if (/[sS]/.test(t[5]))
        mode |= SETGID;
    if (/[tT]/.test(t[8]))
        mode |= STICKY;
    return mode;
}
const WHO = { u: 0o4700, g: 0o2070, o: 0o1007 };
/**
 * Apply a symbolic change such as `u+x,go-w` or `a=r,u+w` to a mode, the way
 * `chmod` does for a regular file. With no who-letters the change applies to
 * everyone (real chmod would also respect your umask there).
 * Returns an error message for anything it can't parse.
 */
export function applySymbolic(mode, expr, isDir = false) {
    const clauses = expr.replace(/\s+/g, '').split(',');
    if (clauses.some((c) => !c))
        return 'Empty clause: check for a stray comma.';
    let m = mode & 0o7777;
    for (const clause of clauses) {
        const head = clause.match(/^[ugoa]*/)[0];
        let rest = clause.slice(head.length);
        if (!rest)
            return `“${clause}” needs an operator: +, - or =.`;
        let who = 0;
        for (const w of head || 'a')
            who |= w === 'a' ? 0o7777 : WHO[w];
        const whoSet = head || 'a';
        while (rest) {
            const op = rest[0];
            if (!'+-='.includes(op))
                return `Expected +, - or = in “${clause}”, found “${op}”.`;
            const pm = rest.slice(1).match(/^([ugo]|[rwxXst]*)/)[0];
            rest = rest.slice(1 + pm.length);
            let bits = 0;
            if (/^[ugo]$/.test(pm)) {
                // copy another class's permissions, e.g. g=u
                const src = pm === 'u' ? (m >> 6) & 7 : pm === 'g' ? (m >> 3) & 7 : m & 7;
                bits = (src << 6) | (src << 3) | src;
            }
            else {
                for (const p of pm) {
                    if (p === 'r')
                        bits |= 0o444;
                    else if (p === 'w')
                        bits |= 0o222;
                    else if (p === 'x')
                        bits |= 0o111;
                    else if (p === 'X') {
                        if (isDir || m & 0o111)
                            bits |= 0o111;
                    }
                    else if (p === 's')
                        bits |= SETUID | SETGID;
                    else if (p === 't')
                        bits |= STICKY;
                }
            }
            // s only means something for u and g; t only for o (or a).
            let mask = who;
            if (!/[ua]/.test(whoSet))
                mask &= ~SETUID;
            if (!/[ga]/.test(whoSet))
                mask &= ~SETGID;
            if (!/[oa]/.test(whoSet))
                mask &= ~STICKY;
            const eff = bits & mask;
            if (op === '+')
                m |= eff;
            else if (op === '-')
                m &= ~eff;
            else
                m = (m & ~((who & 0o777) | (mask & 0o7000))) | eff;
        }
    }
    return m & 0o7777;
}
/** A plain-English sentence per class. */
export function describe(mode) {
    const say = (who, b) => {
        const can = [b & 4 && 'read', b & 2 && 'write', b & 1 && 'execute'].filter(Boolean);
        if (!can.length)
            return `${who} can't do anything.`;
        const list = can.length === 1 ? can[0] : `${can.slice(0, -1).join(', ')} and ${can[can.length - 1]}`;
        return `${who} can ${list}.`;
    };
    const out = [say('Owner', (mode >> 6) & 7), say('Group', (mode >> 3) & 7), say('Others', mode & 7)];
    if (mode & SETUID)
        out.push('Setuid: the file runs as its owner, whoever starts it.');
    if (mode & SETGID)
        out.push('Setgid: runs as the file’s group; on a directory, new files inherit its group.');
    if (mode & STICKY)
        out.push('Sticky: in this directory only a file’s owner can delete or rename it (like /tmp).');
    if (mode & 0o002)
        out.push('Warning: anyone on the system can write to this.');
    return out;
}
