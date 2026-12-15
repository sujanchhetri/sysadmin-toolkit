/** Text encodings, UTF-8 safe. Pure, tested in tests/encode.test.mjs. */
const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });
function bytesToBase64(b) {
    let s = '';
    for (let i = 0; i < b.length; i += 0x8000)
        s += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return btoa(s);
}
function base64ToBytes(s) {
    const clean = s.replace(/\s+/g, '');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1)
        throw new Error('That isn’t valid Base64.');
    const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++)
        out[i] = bin.charCodeAt(i);
    return out;
}
function utf8(b) {
    try {
        return dec.decode(b);
    }
    catch {
        throw new Error('Decoded fine, but the result isn’t UTF-8 text (it’s probably binary data).');
    }
}
export function encode(codec, text) {
    const b = enc.encode(text);
    switch (codec) {
        case 'base64':
            return bytesToBase64(b);
        case 'base64url':
            return bytesToBase64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        case 'url':
            return encodeURIComponent(text);
        case 'hex':
            return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
    }
}
/** Throws an Error with a readable message when the input doesn't decode. */
export function decode(codec, text) {
    switch (codec) {
        case 'base64':
            return utf8(base64ToBytes(text));
        case 'base64url': {
            const t = text.replace(/\s+/g, '');
            if (/[+/]/.test(t))
                throw new Error('That has + or /, so it’s plain Base64, not Base64URL.');
            return utf8(base64ToBytes(t.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')));
        }
        case 'url':
            try {
                return decodeURIComponent(text.replace(/\+/g, ' '));
            }
            catch {
                throw new Error('That has a % that isn’t followed by two hex digits.');
            }
        case 'hex': {
            const t = text.replace(/^0x/i, '').replace(/[\s:-]/g, '');
            if (!/^[0-9a-fA-F]*$/.test(t))
                throw new Error('Hex can only contain 0–9 and a–f.');
            if (t.length % 2)
                throw new Error('Hex needs an even number of digits.');
            const out = new Uint8Array(t.length / 2);
            for (let i = 0; i < out.length; i++)
                out[i] = parseInt(t.slice(i * 2, i * 2 + 2), 16);
            return utf8(out);
        }
    }
}
/** If the text looks like a JWT, return its decoded header and payload. */
export function peekJwt(text) {
    const parts = text.trim().split('.');
    if (parts.length !== 3 || !parts[0].startsWith('eyJ'))
        return null;
    try {
        const header = JSON.stringify(JSON.parse(decode('base64url', parts[0])), null, 2);
        const payload = JSON.stringify(JSON.parse(decode('base64url', parts[1])), null, 2);
        return { header, payload };
    }
    catch {
        return null;
    }
}
