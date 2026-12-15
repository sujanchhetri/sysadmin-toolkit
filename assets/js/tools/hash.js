import { $, showErr, tabs } from '../dom.js';
const ALGS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
const MAX_FILE = 2 * 1024 ** 3;
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
export function initHash() {
    const out = $('ha-out');
    const text = $('ha-in');
    const drop = $('ha-drop');
    const file = $('ha-file');
    const fname = $('ha-fname');
    const cmp = $('ha-cmp');
    const verdict = $('ha-verdict');
    const err = $('ha-err');
    let mode = 'text';
    let fileData = null;
    let seq = 0;
    if (!crypto.subtle) {
        showErr(err, 'Your browser only allows hashing on secure (https) pages. Open the site over https.');
        return;
    }
    const compare = () => {
        const want = cmp.value.trim().toLowerCase().split(/\s+/)[0] ?? '';
        let hit = false;
        out.querySelectorAll('[data-alg]').forEach((row) => {
            const m = !!want && row.querySelector('code').textContent === want;
            row.classList.toggle('match', m);
            hit || (hit = m);
        });
        verdict.hidden = !want;
        verdict.className = `verdict ${hit ? 'yes' : 'no'}`;
        verdict.textContent = hit
            ? '✓ Match. The data is exactly what the publisher hashed.'
            : /^[0-9a-f]{32}$/.test(want)
                ? 'That looks like an MD5 (32 hex digits). Run md5sum locally to check it.'
                : '✗ No match with any of these. Check you hashed the right file and copied the whole checksum.';
    };
    const run = async () => {
        const my = ++seq;
        const data = mode === 'text' ? new TextEncoder().encode(text.value) : fileData;
        if (!data) {
            out.querySelectorAll('code').forEach((c) => (c.textContent = ''));
            compare();
            return;
        }
        const results = await Promise.all(ALGS.map((a) => crypto.subtle.digest(a, data)));
        if (my !== seq)
            return; // a newer input won
        out.querySelectorAll('[data-alg]').forEach((row, i) => (row.querySelector('code').textContent = hex(results[i])));
        compare();
    };
    const loadFile = async (f) => {
        if (f.size > MAX_FILE) {
            showErr(err, `${f.name} is over 2 GB, which is more than a browser tab can hash in one go. Use sha256sum for this one.`);
            return;
        }
        showErr(err, null);
        fname.textContent = `Reading ${f.name}…`;
        fileData = await f.arrayBuffer();
        fname.textContent = `${f.name} · ${f.size.toLocaleString('en-US')} bytes`;
        run();
    };
    tabs($('ha-mode'), (b) => {
        mode = b.dataset.mode;
        $('ha-textwrap').hidden = mode !== 'text';
        drop.hidden = mode !== 'file';
        run();
    });
    text.addEventListener('input', run);
    cmp.addEventListener('input', compare);
    file.addEventListener('change', () => file.files?.[0] && loadFile(file.files[0]));
    drop.addEventListener('dragover', (e) => {
        e.preventDefault();
        drop.classList.add('over');
    });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (e) => {
        e.preventDefault();
        drop.classList.remove('over');
        const f = e.dataTransfer?.files[0];
        if (f)
            loadFile(f);
    });
    run();
}
