import type { RoomAppearance } from '../content/types';
import { button, element, icon } from './dom';

// ヘッダーは見た目とLINK操作の通知のみを担当し、モーダルの状態は持たない。
export function createHeader(appearance: RoomAppearance, onLinks: () => void) {
  const header = element('header', 'sign');
  const brand = element('div', 'brand');
  const portrait = element('img', 'brand-avatar');
  portrait.src = appearance.portrait.src;
  portrait.alt = appearance.portrait.alt;
  const links = button('quiet', 'LINK（外部リンクを開く）', onLinks);
  links.id = 'connect'; links.append(icon('link'), 'LINK');
  brand.append(portrait, element('span', 'mark', appearance.brand));
  header.append(brand, links);
  return {node:header,links};
}
