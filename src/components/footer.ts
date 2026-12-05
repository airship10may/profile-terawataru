import { button, element } from './dom';

// 追加の案内導線。左側の検証用ラベルはfixtureの親だけが設定する。
export function createFooter(onGuide: () => void, label = ''): HTMLElement {
  const node = element('footer', 'foot');
  const guide = button('', '案内をもう一度', onGuide); guide.id = 'guide'; guide.textContent = '案内をもう一度';
  node.append(element('span', '', label), guide);
  return node;
}
