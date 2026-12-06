// 固定のUI構造と、コンテンツ由来のテキストを分離する小さなDOM補助。
export function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
export function button(className: string, label: string, onClick: () => void): HTMLButtonElement {
  const node = element('button', className);
  node.type = 'button';
  node.setAttribute('aria-label', label);
  node.addEventListener('click', onClick);
  return node;
}
// SVGは静的な操作アイコンだけ。外部原稿のHTMLを挿入しない。
export function icon(kind: 'link' | 'prev' | 'next' | 'click' | 'article' | 'message' | 'shield'): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const paths = {
    link: ['M10 13a4 4 0 0 0 6 .4l4-4a4 4 0 0 0-5.7-5.7l-2.3 2.3M14 11a4 4 0 0 0-6-.4l-4 4a4 4 0 0 0 5.7 5.7l2.3-2.3'],
    article: ['M6 3h9l4 4v14H5V3h1','M14 3v5h5','M8 12h8M8 16h8'],
    message: ['M20 11.5a7.5 7.5 0 0 1-7.5 7.5H9l-5 3 1.5-5A7.5 7.5 0 0 1 4 11.5V10a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7z'],
    shield: ['M12 3 4.5 6v5c0 4.6 3.1 7.8 7.5 10 4.4-2.2 7.5-5.4 7.5-10V6L12 3Z','M9 12l2 2 4-4'],
    prev: ['m15 6-6 6 6 6'], next: ['m9 6 6 6-6 6'],
    click: ['M8 13V6a2 2 0 0 1 4 0v6l1-1a2 2 0 0 1 3 1 2 2 0 0 1 3 2v3a5 5 0 0 1-5 5h-2a5 5 0 0 1-4-2l-4-5a2 2 0 0 1 3-2l1 1','M3 6h1m12-4 1-1M4 2l1 1'],
  }[kind];
  if (kind !== 'prev' && kind !== 'next') {
    svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', kind === 'click' ? '1.7' : '1.6');
    svg.setAttribute('stroke-linecap', 'round'); svg.setAttribute('stroke-linejoin', 'round');
  }
  if (kind === 'link' || kind === 'article' || kind === 'message') { svg.setAttribute('width', '17'); svg.setAttribute('height', '17'); }
  if(kind==='shield'){svg.setAttribute('width','16');svg.setAttribute('height','16');svg.setAttribute('stroke-width','1.5');}
  if (kind === 'click') svg.classList.add('click-icon');
  for (const d of paths) { const path = document.createElementNS(ns, 'path'); path.setAttribute('d', d); svg.append(path); }
  return svg;
}
