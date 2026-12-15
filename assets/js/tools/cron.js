import { $, tabs, pressed } from '../dom.js';
import { parseCron, describe, nextRuns } from '../lib/cron.js';
import { relative } from '../lib/epoch.js';
export function initCron() {
    const input = $('cr-in');
    const out = $('cr-out');
    const runs = $('cr-runs');
    const fields = [...$('cr-fields').querySelectorAll('b')];
    const tzGroup = $('cron').querySelector('.tabs');
    const tzNote = $('cr-tz');
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const fmt = (d, utc) => new Intl.DateTimeFormat('en-GB', {
        weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
        timeZone: utc ? 'UTC' : undefined,
    }).format(d);
    const run = () => {
        const utc = pressed(tzGroup).dataset.tz === 'utc';
        const raw = input.value.trim();
        const parts = raw.startsWith('@') ? [] : raw.split(/\s+/);
        fields.forEach((b, i) => (b.textContent = parts[i] ?? (raw.startsWith('@') ? '·' : '?')));
        try {
            const c = parseCron(raw);
            if (c.macro) {
                const p = [c.minute, c.hour, c.dom, c.month, c.dow];
                fields.forEach((b, i) => (b.textContent = p[i].raw));
            }
            out.textContent = describe(c);
            out.classList.remove('bad');
            input.classList.remove('bad');
            const now = new Date();
            const list = nextRuns(c, now, 6, utc);
            runs.innerHTML = list.length
                ? list.map((d) => `<li><span>${fmt(d, utc)}</span><span class="in">${relative(d.getTime(), now.getTime())}</span></li>`).join('')
                : '<li><span>Never: that date doesn’t exist in the next eight years.</span></li>';
        }
        catch (e) {
            out.textContent = e.message;
            out.classList.add('bad');
            input.classList.add('bad');
            runs.innerHTML = '';
        }
        tzNote.textContent = utc
            ? 'Times in UTC. Most servers run cron in UTC, but check: cron uses the server’s own time zone.'
            : `Times in your time zone (${zone}). Cron itself uses the server’s time zone, often UTC.`;
    };
    input.addEventListener('input', run);
    tabs(tzGroup, run);
    run();
    // keep "in 3 minutes" honest
    setInterval(() => {
        if (document.visibilityState === 'visible')
            run();
    }, 30000);
}
