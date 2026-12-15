import { $, showErr } from '../dom.js';
import { parseSize, SI, IEC, trim, human, transferTime } from '../lib/bytes.js';
export function initBytes() {
    const input = $('by-in');
    const err = $('by-err');
    const read = $('by-read');
    const si = $('by-si');
    const iec = $('by-iec');
    const xfer = $('by-xfer');
    const table = (dl, units, base, bytes) => {
        dl.innerHTML = units
            .map((u, i) => {
            const v = bytes / base ** i;
            return `<div><dt>${u}</dt><dd><code>${trim(v, i === 0 ? 0 : 4)}</code><button class="cp" type="button" aria-label="Copy ${u}">copy</button></dd></div>`;
        })
            .join('');
    };
    const run = () => {
        const b = parseSize(input.value);
        if (showErr(err, typeof b === 'string' ? b : null, input) || typeof b === 'string')
            return;
        table(si, SI.slice(0, 6), 1000, b);
        table(iec, IEC.slice(0, 6), 1024, b);
        si.firstElementChild?.remove();
        iec.firstElementChild?.remove();
        read.innerHTML = `That's <b>${trim(b, 0)} bytes</b> (${trim(b * 8, 0)} bits). Drives sold as ${human(b, false)} show up as <b>${human(b, true)}</b> in tools that count in 1024s.`;
        xfer.querySelectorAll('[data-bps]').forEach((c) => (c.textContent = transferTime(b, Number(c.dataset.bps))));
    };
    input.addEventListener('input', run);
    run();
}
