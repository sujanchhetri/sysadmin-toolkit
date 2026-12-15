import { $, tabs, pressed } from '../dom.js';
export function initHttp() {
    const q = $('ht-q');
    const cls = $('ht-cls');
    const rows = [...$('ht-list').querySelectorAll('li')];
    const none = $('ht-none');
    const run = () => {
        const c = pressed(cls).dataset.c;
        const words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
        let shown = 0;
        for (const li of rows) {
            const code = li.dataset.code;
            const okClass = c === 'all' || (c === 'common' ? li.classList.contains('common') : code.startsWith(c));
            const okText = words.every((w) => li.dataset.q.includes(w));
            const show = okClass && okText;
            li.classList.toggle('hide', !show);
            if (show)
                shown++;
        }
        none.hidden = shown > 0;
    };
    q.addEventListener('input', run);
    tabs(cls, run);
    run();
}
