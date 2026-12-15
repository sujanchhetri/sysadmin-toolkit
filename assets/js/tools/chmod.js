import { $, setK, showErr } from '../dom.js';
import { toOctal, fromOctal, toSymbolic, fromSymbolic, applySymbolic, toAssign, describe } from '../lib/chmod.js';
export function initChmod() {
    const root = $('chmod');
    const boxes = [...root.querySelectorAll('input[data-bit]')];
    const oct = $('ch-oct');
    const sym = $('ch-sym');
    const expr = $('ch-expr');
    const err = $('ch-err');
    const desc = $('ch-desc');
    let mode = 0o755;
    const render = (from) => {
        for (const b of boxes)
            b.checked = !!(mode & Number(b.dataset.bit));
        root.querySelectorAll('[data-oct]').forEach((td) => (td.textContent = String((mode >> Number(td.dataset.oct)) & 7)));
        if (from !== oct) {
            oct.value = toOctal(mode);
            oct.classList.remove('bad');
        }
        if (from !== sym) {
            sym.value = toSymbolic(mode);
            sym.classList.remove('bad');
        }
        $('ch-ls').textContent = toSymbolic(mode);
        setK(root, 'cmd', `chmod ${toOctal(mode)} file`);
        setK(root, 'assign', `chmod ${toAssign(mode)} file`);
        setK(root, 'stat', toOctal(mode));
        desc.innerHTML = '';
        for (const line of describe(mode)) {
            const li = document.createElement('li');
            li.textContent = line;
            if (line.startsWith('Warning'))
                li.style.color = 'var(--warn)';
            desc.append(li);
        }
    };
    boxes.forEach((b) => b.addEventListener('change', () => {
        mode = b.checked ? mode | Number(b.dataset.bit) : mode & ~Number(b.dataset.bit);
        showErr(err, null);
        render();
    }));
    oct.addEventListener('input', () => {
        const m = fromOctal(oct.value);
        if (showErr(err, m === null ? 'Octal modes use digits 0–7, three or four of them.' : null, oct) || m === null)
            return;
        mode = m;
        render(oct);
    });
    sym.addEventListener('input', () => {
        const m = fromSymbolic(sym.value);
        if (showErr(err, m === null ? 'Use nine characters like rwxr-xr-x (or paste a whole ls -l mode).' : null, sym) || m === null)
            return;
        mode = m;
        render(sym);
    });
    const apply = () => {
        if (!expr.value.trim())
            return;
        const r = applySymbolic(mode, expr.value);
        if (showErr(err, typeof r === 'string' ? r : null, expr) || typeof r === 'string')
            return;
        mode = r;
        render();
    };
    $('ch-apply').addEventListener('click', apply);
    expr.addEventListener('keydown', (e) => {
        if (e.key === 'Enter')
            apply();
    });
    root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
        mode = parseInt(b.dataset.mode, 8);
        showErr(err, null);
        render();
    }));
    render();
}
