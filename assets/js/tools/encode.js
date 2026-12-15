import { $, showErr, tabs, pressed } from '../dom.js';
import { encode, decode, peekJwt } from '../lib/encode.js';
const NAMES = { base64: 'Base64', base64url: 'Base64URL', url: 'URL-encoded', hex: 'Hex' };
export function initEncode() {
    const codecs = $('en-codec');
    const dirs = $('en-dir');
    const input = $('en-in');
    const out = $('en-out');
    const err = $('en-err');
    const jwt = $('en-jwt');
    const run = () => {
        const codec = pressed(codecs).dataset.codec;
        const dir = pressed(dirs).dataset.dir;
        $('en-inlab').textContent = dir === 'encode' ? 'Text' : NAMES[codec];
        $('en-outlab').textContent = dir === 'encode' ? NAMES[codec] : 'Text';
        try {
            out.value = dir === 'encode' ? encode(codec, input.value) : decode(codec, input.value);
            showErr(err, null, input);
        }
        catch (e) {
            out.value = '';
            showErr(err, e.message, input);
        }
        const j = peekJwt(input.value);
        jwt.hidden = !j;
        if (j) {
            $('en-jwt-h').textContent = j.header;
            $('en-jwt-p').textContent = j.payload;
        }
    };
    tabs(codecs, run);
    tabs(dirs, run);
    input.addEventListener('input', run);
    $('en-swap').addEventListener('click', () => {
        if (!out.value)
            return;
        input.value = out.value;
        const other = dirs.querySelector('button[aria-pressed="false"]');
        other.click();
    });
    run();
}
