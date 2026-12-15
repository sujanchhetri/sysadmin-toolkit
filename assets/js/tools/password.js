import { $, fill } from '../dom.js';
import { pool, password, entropyBits, strength } from '../lib/secrets.js';
/** Rough time to try half the space at 10 billion guesses a second (an offline GPU rig). */
function crackTime(bits) {
    const secs = 2 ** (bits - 1) / 1e10;
    const year = 31557600;
    if (secs < 1)
        return 'instantly';
    if (secs < 3600)
        return `${Math.round(secs / 60) || 1} minutes`;
    if (secs < 86400 * 2)
        return `${Math.round(secs / 3600)} hours`;
    if (secs < year)
        return `${Math.round(secs / 86400)} days`;
    const y = secs / year;
    if (y < 1e6)
        return `${Math.round(y).toLocaleString('en-US')} years`;
    const sup = String(Math.floor(Math.log10(y))).replace(/\d/g, (d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]);
    return `10${sup} years`;
}
const paint = (p) => [...p]
    .map((c) => {
    const e = c.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return /\d/.test(c) ? `<span class="d">${e}</span>` : /[a-zA-Z]/.test(c) ? e : `<span class="s">${e}</span>`;
})
    .join('');
export function initPassword() {
    const len = $('pw-len');
    const range = $('pw-range');
    const sets = [...$('pw-sets').querySelectorAll('input')];
    const amb = $('pw-amb');
    const out = $('pw-out');
    const meter = $('pw-meter');
    const bitsEl = $('pw-bits');
    const run = () => {
        let n = Math.round(Number(len.value));
        if (!Number.isFinite(n))
            n = 20;
        n = Math.min(128, Math.max(4, n));
        const chosen = sets.filter((s) => s.checked).map((s) => s.dataset.set);
        if (!chosen.length) {
            sets[0].checked = true;
            chosen.push('lower');
        }
        const groups = pool(chosen, amb.checked);
        const size = groups.join('').length;
        const bits = entropyBits(n, size);
        const st = strength(bits);
        meter.dataset.l = String(st.level);
        bitsEl.innerHTML = `<b>${st.label}</b> · ${Math.round(bits)} bits from ${size} possible characters. About ${crackTime(bits)} to crack offline at 10 billion guesses a second.`;
        out.innerHTML = '';
        for (let i = 0; i < 5; i++) {
            const p = password(n, groups, fill);
            const li = document.createElement('li');
            li.innerHTML = `<code>${paint(p)}</code><button class="cp" type="button" aria-label="Copy password ${i + 1}">copy</button>`;
            out.append(li);
        }
    };
    range.addEventListener('input', () => {
        len.value = range.value;
        run();
    });
    len.addEventListener('change', () => {
        range.value = String(Math.min(64, Math.max(8, Number(len.value) || 20)));
        run();
    });
    sets.forEach((s) => s.addEventListener('change', run));
    amb.addEventListener('change', run);
    $('pw-go').addEventListener('click', run);
    run();
}
