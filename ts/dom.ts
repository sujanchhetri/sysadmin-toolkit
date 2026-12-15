/** Small DOM helpers shared by every tool. */

export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} is missing from the page`);
  return el as T;
}

/** Set the text of `[data-k=key]` inside `root`, flashing the row when it changes. */
export function setK(root: HTMLElement, key: string, value: string): void {
  const el = root.querySelector<HTMLElement>(`[data-k="${key}"]`);
  if (!el || el.textContent === value) return;
  el.textContent = value;
  const row = el.closest('div');
  if (row) {
    row.classList.remove('flash');
    void row.offsetWidth;
    row.classList.add('flash');
  }
}

/** Show or hide an error line. Returns true when there is an error. */
export function showErr(el: HTMLElement, msg: string | null, input?: HTMLElement): boolean {
  el.hidden = !msg;
  el.textContent = msg ?? '';
  input?.classList.toggle('bad', !!msg);
  input?.setAttribute('aria-invalid', msg ? 'true' : 'false');
  return !!msg;
}

let toastTimer = 0;
export function toast(msg: string): void {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove('show'), 1600);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers that block the async clipboard (e.g. plain http).
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/** Every `.cp` button copies its row's value, or the element named in data-copy-from. */
export function initCopy(): void {
  document.addEventListener('click', async (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button.cp');
    if (!btn || btn.id === 'en-swap') return;
    let text = '';
    const from = btn.dataset.copyFrom;
    if (from) {
      const src = document.getElementById(from);
      text = src instanceof HTMLTextAreaElement || src instanceof HTMLInputElement ? src.value : src?.textContent ?? '';
    } else {
      const holder = btn.closest('li, div');
      text = holder?.querySelector('code, output')?.textContent ?? '';
    }
    text = text.trim();
    if (!text) return;
    const ok = await copyText(text);
    toast(ok ? `Copied ${text.length > 42 ? text.slice(0, 40) + '…' : text}` : 'Copy failed: select and copy by hand');
    if (ok) {
      const label = btn.textContent;
      btn.classList.add('done');
      btn.textContent = 'copied';
      setTimeout(() => {
        btn.classList.remove('done');
        btn.textContent = label;
      }, 1200);
    }
  });
}

/** `.ex[data-for=id]` buttons put their text in that input and re-run the tool. */
export function initExamples(): void {
  document.querySelectorAll<HTMLElement>('.ex[data-for]').forEach((box) => {
    const input = document.getElementById(box.dataset.for!) as HTMLInputElement | null;
    if (!input) return;
    box.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      input.value = b.textContent ?? '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
  });
}

/** Wire a `.tabs` group: one pressed button at a time. Calls back with the chosen button. */
export function tabs(group: HTMLElement, onPick: (b: HTMLButtonElement) => void): void {
  group.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b || b.getAttribute('aria-pressed') === 'true') return;
    group.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    onPick(b);
  });
}

export const pressed = (group: HTMLElement): HTMLButtonElement =>
  group.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')!;

export const fill: (b: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b);
