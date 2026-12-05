import type { Artwork } from '../content/types';
import { element } from './dom';

// 額縁と作品を独立して重ねる。作品の読み込みに失敗してもカードと操作は残す。
export function createFramedArtwork(frameUrl: string, initial: Artwork) {
  const node = element('div', 'art');
  const image = element('img', 'artwork-image'); image.id = 'artwork';
  const frame = element('img', 'frame-asset'); frame.src = frameUrl; frame.alt = ''; frame.setAttribute('aria-hidden','true');
  const fallback = element('span', 'artwork-fallback', '絵画を表示できません'); fallback.hidden = true;
  image.addEventListener('load', () => { image.hidden = false; fallback.hidden = true; });
  image.addEventListener('error', () => { image.hidden = true; fallback.hidden = false; });
  frame.addEventListener('error', () => { frame.hidden = true; node.classList.add('frame-unavailable'); });
  const update = (artwork: Artwork) => {
    // 同じ画像を再利用する場合は取得状態を保持し、代替文だけ同期する。
    fallback.textContent = artwork.alt + '（絵画を表示できません）';
    image.alt = artwork.alt;
    if (image.getAttribute('src') === artwork.src) return;
    image.hidden = false; fallback.hidden = true; image.src = artwork.src;
  };
  node.append(image, fallback, frame); update(initial);
  return { node, update };
}
