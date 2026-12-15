/** Page-level behaviour: search, category filter, side index, motion. */
import { $ } from './dom.js';
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export function initPage() {
    const q = $('q');
    const tools = [...document.querySelectorAll('section.tool')];
    const cats = [...document.querySelectorAll('.cat')];
    const chips = [...document.querySelectorAll('.segs.cats .seg')];
    const links = [...document.querySelectorAll('.side a[data-tool]')];
    const nores = $('nores');
    let cat = 'all';
    const filter = () => {
        const words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
        let shown = 0;
        for (const t of tools) {
            const okCat = cat === 'all' || t.dataset.cat === cat;
            const okQ = words.every((w) => t.dataset.search.split(' ').some((s) => s.startsWith(w) || (w.length > 2 && s.includes(w))));
            const show = okCat && okQ;
            t.classList.toggle('hide', !show);
            if (show) {
                shown++;
                t.classList.add('in');
            }
            links.find((a) => a.dataset.tool === t.id)?.classList.toggle('dim', !show);
        }
        for (const c of cats)
            c.classList.toggle('hide', !c.querySelector('section.tool:not(.hide)'));
        nores.hidden = shown > 0;
        $('nores-q').textContent = q.value.trim();
    };
    q.addEventListener('input', filter);
    q.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            q.value = '';
            filter();
            q.blur();
        }
        if (e.key === 'Enter') {
            const first = tools.find((t) => !t.classList.contains('hide'));
            if (first) {
                first.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
                history.replaceState(null, '', `#${first.id}`);
                first.querySelector('input:not([type=checkbox]),textarea')?.focus({ preventScroll: true });
            }
        }
    });
    nores.addEventListener('click', (e) => {
        const b = e.target.closest('[data-q]');
        if (!b)
            return;
        q.value = b.dataset.q;
        filter();
    });
    document.addEventListener('keydown', (e) => {
        const t = e.target;
        const typing = t.closest('input,textarea,select,[contenteditable]');
        if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            q.focus();
            q.select();
        }
    });
    chips.forEach((c) => c.addEventListener('click', () => {
        cat = c.dataset.cat;
        chips.forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
        filter();
    }));
    // Side index follows the tool in view.
    const io = new IntersectionObserver((entries) => {
        for (const en of entries) {
            if (!en.isIntersecting)
                continue;
            links.forEach((a) => a.classList.toggle('on', a.dataset.tool === en.target.id));
        }
    }, { rootMargin: '-30% 0px -60% 0px' });
    tools.forEach((t) => io.observe(t));
    // Reveal on scroll.
    if ('IntersectionObserver' in window && !reduced()) {
        const rv = new IntersectionObserver((entries) => {
            for (const en of entries) {
                if (en.isIntersecting) {
                    en.target.classList.add('in');
                    rv.unobserve(en.target);
                }
            }
        }, { rootMargin: '0px 0px -8% 0px' });
        document.querySelectorAll('.reveal').forEach((el) => rv.observe(el));
    }
    else {
        document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
    }
    // A deep link should land on a visible panel.
    if (location.hash)
        document.querySelector(location.hash.replace(/[^#\w-]/g, ''))?.classList.add('in');
    // Scroll progress.
    const bar = document.querySelector('.progress');
    const onScroll = () => {
        const h = document.documentElement;
        const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
        bar?.style.setProperty('--p', p.toFixed(4));
    };
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    // Title: letters drop in one by one.
    const h1 = document.querySelector('[data-split]');
    if (h1 && !reduced()) {
        const text = h1.textContent ?? '';
        h1.innerHTML = [...text].map((ch, i) => `<span class="ch" style="--i:${i}" aria-hidden="true">${ch}</span>`).join('');
    }
}
