import { $, setK, showErr, tabs, pressed, fill } from '../dom.js';
import { uuidV4, uuidV7, inspectUuid } from '../lib/secrets.js';
import { isoUtc } from '../lib/epoch.js';
export function initUuid() {
    const ver = $('uu-ver');
    const n = $('uu-n');
    const up = $('uu-up');
    const nodash = $('uu-nodash');
    const brace = $('uu-brace');
    const out = $('uu-out');
    const insp = $('uu-in');
    const info = $('uu-info');
    const err = $('uu-err');
    const note = $('uu-note');
    const gen = () => {
        const v = pressed(ver).dataset.v;
        const count = Math.min(100, Math.max(1, Math.round(Number(n.value)) || 1));
        const lines = [];
        let ms = Date.now();
        for (let i = 0; i < count; i++) {
            // v7 in one batch: bump the millisecond so they still sort in order
            let u = v === '7' ? uuidV7(ms++, fill) : uuidV4(fill);
            if (nodash.checked)
                u = u.replace(/-/g, '');
            if (up.checked)
                u = u.toUpperCase();
            if (brace.checked)
                u = `{${u}}`;
            lines.push(u);
        }
        out.value = lines.join('\n');
        out.rows = Math.min(10, Math.max(3, count));
    };
    const inspect = () => {
        const r = inspectUuid(insp.value);
        if (showErr(err, typeof r === 'string' ? r : null, insp) || typeof r === 'string') {
            info.style.opacity = '.4';
            note.textContent = '';
            return;
        }
        info.style.opacity = '';
        setK(info, 'version', String(r.version));
        setK(info, 'variant', r.variant);
        setK(info, 'time', r.ms !== undefined ? isoUtc(r.ms) : '— (no timestamp in this version)');
        note.textContent = r.note;
    };
    tabs(ver, gen);
    [n, up, nodash, brace].forEach((el) => el.addEventListener('change', gen));
    $('uu-go').addEventListener('click', gen);
    insp.addEventListener('input', inspect);
    out.addEventListener('focus', () => out.select());
    gen();
    inspect();
}
