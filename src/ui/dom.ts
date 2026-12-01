// 小さな DOM の道具。

type Child = Node | string | number | null | undefined | false | Child[];
type Attrs = Record<string, unknown> & { class?: string; style?: string };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs | null = null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
      else if (k === 'class') el.className = String(v);
      else if (k === 'style') el.setAttribute('style', String(v));
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  append(el, children);
  return el;
}

function append(el: Element, children: Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : String(c));
  }
}

export const img = (src: string, cls = 'px', alt = '') => h('img', { src, class: cls, alt, draggable: 'false' });

/** 画面ぜんたいを差しかえる */
export function mount(root: HTMLElement, ...children: Child[]) {
  root.replaceChildren();
  append(root, children);
  root.scrollTop = 0;
  window.scrollTo(0, 0);
}

/** 重ねて出す小窓。閉じる関数を返す。 */
export function modal(...children: Child[]): () => void {
  const close = () => wrap.remove();
  const box = h('div', { class: 'modal' }, ...children);
  const wrap = h('div', { class: 'modal-wrap', onclick: (e: Event) => { if (e.target === wrap) close(); } }, box);
  document.body.append(wrap);
  return close;
}

export function toast(text: string) {
  const t = h('div', { class: 'toast' }, text);
  document.body.append(t);
  setTimeout(() => t.classList.add('out'), 1800);
  setTimeout(() => t.remove(), 2300);
}

export const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
