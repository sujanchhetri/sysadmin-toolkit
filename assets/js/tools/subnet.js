import { $, setK, showErr } from '../dom.js';
import { parseCidr, subnet, fmtIPv4, split } from '../lib/subnet.js';
export function initSubnet() {
    const input = $('sn-in');
    const out = $('sn-out');
    const err = $('sn-err');
    const bits = $('sn-bits');
    const sel = $('sn-split');
    const list = $('sn-splitout');
    const note = $('sn-splitnote');
    // 32 bit cells, built once
    for (let o = 0; o < 4; o++) {
        const oct = document.createElement('span');
        oct.className = 'oct';
        for (let i = 0; i < 8; i++)
            oct.append(document.createElement('i'));
        bits.append(oct);
    }
    const cells = [...bits.querySelectorAll('i')];
    let wanted = 0; // remembered split target, kept when the prefix changes
    const run = () => {
        const r = parseCidr(input.value);
        if (showErr(err, typeof r === 'string' ? r : null, input) || typeof r === 'string') {
            out.style.opacity = '.4';
            return;
        }
        out.style.opacity = '';
        const s = subnet(r.ip, r.prefix);
        setK(out, 'cidr', `${fmtIPv4(s.network)}/${s.prefix}`);
        setK(out, 'network', fmtIPv4(s.network));
        setK(out, 'broadcast', s.prefix >= 31 ? '— (none on /31 and /32)' : fmtIPv4(s.broadcast));
        setK(out, 'mask', `${fmtIPv4(s.mask)}  /${s.prefix}`);
        setK(out, 'wildcard', fmtIPv4(s.wildcard));
        setK(out, 'first', fmtIPv4(s.first));
        setK(out, 'last', fmtIPv4(s.last));
        setK(out, 'usable', s.usable.toLocaleString('en-US'));
        setK(out, 'total', s.total.toLocaleString('en-US'));
        setK(out, 'kind', s.kind);
        setK(out, 'int', String(s.ip));
        out.querySelector('[data-k="usable"]').closest('div').classList.add('hl');
        for (let i = 0; i < 32; i++) {
            const c = cells[i];
            c.textContent = String((s.ip >>> (31 - i)) & 1);
            c.classList.toggle('n', i < s.prefix);
        }
        // split options: up to 12 levels deeper, max /32
        const opts = [];
        for (let p = s.prefix + 1; p <= Math.min(32, s.prefix + 12); p++) {
            const n = 2 ** (p - s.prefix);
            opts.push(`<option value="${p}">/${p} · ${n.toLocaleString('en-US')} subnets of ${(2 ** (32 - p)).toLocaleString('en-US')}</option>`);
        }
        sel.innerHTML = opts.length ? opts.join('') : '<option value="">a /32 can’t be split</option>';
        sel.disabled = !opts.length;
        const target = wanted > s.prefix && wanted <= Math.min(32, s.prefix + 12) ? wanted : Math.min(32, s.prefix + 2);
        if (opts.length)
            sel.value = String(target);
        renderSplit(s.network, s.prefix);
    };
    const renderSplit = (network, prefix) => {
        const into = Number(sel.value);
        if (!into) {
            list.innerHTML = '';
            note.textContent = '';
            return;
        }
        const { count, nets } = split(network, prefix, into, 128);
        const size = 2 ** (32 - into);
        list.innerHTML = nets
            .map((n) => `<li><b>${fmtIPv4(n)}</b>/${into}${size > 2 ? `<br>${fmtIPv4(n + 1)} – ${fmtIPv4(n + size - 2)}` : ''}</li>`)
            .join('');
        note.textContent = count > nets.length ? `Showing the first ${nets.length} of ${count.toLocaleString('en-US')}.` : '';
    };
    input.addEventListener('input', run);
    sel.addEventListener('change', () => {
        wanted = Number(sel.value);
        const r = parseCidr(input.value);
        if (typeof r !== 'string')
            renderSplit(subnet(r.ip, r.prefix).network, r.prefix);
    });
    run();
}
