import { $, setK, showErr } from '../dom.js';
import { parseTime, isoUtc, isoLocal, relative } from '../lib/epoch.js';
export function initEpoch() {
    const input = $('ep-in');
    const out = $('ep-out');
    const err = $('ep-err');
    const read = $('ep-read');
    const now = $('ep-now');
    const run = () => {
        const r = parseTime(input.value);
        if (showErr(err, typeof r === 'string' ? r : null, input) || typeof r === 'string') {
            read.textContent = '';
            return;
        }
        if (!isFinite(r.ms) || Math.abs(r.ms) > 8.64e15) {
            showErr(err, 'That’s outside the range a date can hold (about ±270,000 years).', input);
            return;
        }
        read.textContent = `Read as ${r.read}.`;
        const d = new Date(r.ms);
        setK(out, 's', String(Math.floor(r.ms / 1000)));
        setK(out, 'ms', String(Math.round(r.ms)));
        setK(out, 'utc', isoUtc(r.ms));
        setK(out, 'local', isoLocal(r.ms));
        setK(out, 'rfc', d.toUTCString().replace('GMT', '+0000'));
        setK(out, 'human', new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'long' }).format(d));
        setK(out, 'rel', relative(r.ms, Date.now()));
        const y2038 = r.ms / 1000 > 2147483647;
        out.querySelector('[data-k="s"]').closest('div').title = y2038 ? 'Past 2038-01-19: too big for a signed 32-bit time_t' : '';
    };
    const tick = () => {
        now.textContent = String(Math.floor(Date.now() / 1000));
    };
    tick();
    setInterval(() => {
        tick();
        setK(out, 'rel', (() => {
            const r = parseTime(input.value);
            return typeof r === 'string' ? '' : relative(r.ms, Date.now());
        })());
    }, 1000);
    $('ep-use').addEventListener('click', () => {
        input.value = now.textContent ?? '';
        run();
    });
    input.addEventListener('input', run);
    run();
}
