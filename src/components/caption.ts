import type { ExhibitSummary } from '../content/types';
import { button, element, icon } from './dom';

// 展示解説板。ネイティブbutton一つの操作面をCSSでカード全体に広げる。
export function createCaption(onDetail: () => void, titles: readonly string[] = []) {
  const isLongTitle = (value: string) => [...value].length >= 9;
  const node = element('div', 'caption-panel');
  // 長い題名を含む展示集合だけ、狭小画面で全カードの題名領域を揃える。
  node.classList.toggle('caption-panel--compact-titles', titles.some(isLongTitle));
  const pins = ['pin pin-l','pin pin-r'].map(name => { const p = element('span', name); p.setAttribute('aria-hidden','true'); return p; });
  const number = element('div', 'num'); number.id = 'number';
  const title = element('h1'); title.id = 'title';
  const titleText = element('span'); title.append(titleText);
  const lead = element('p', 'tagline'); lead.id = 'tagline';
  const detail = button('detailbtn', '詳細を見る', onDetail); detail.id = 'detail';
  const label = element('span', '', '詳細を見る'); label.id = 'detail-label';
  detail.setAttribute('aria-labelledby', 'title detail-label'); detail.append(icon('click'), label);
  node.append(...pins, number, title, lead, detail);
  function update(exhibit: ExhibitSummary, displayNumber: string) {
    number.textContent = 'EXHIBIT ' + displayNumber;
    titleText.textContent = exhibit.title;
    // 狭小画面では長い題名だけ字組みを調整する。省略や強制改行はしない。
    title.classList.toggle('long-title', isLongTitle(exhibit.title));
    lead.textContent = exhibit.lead;
  }
  return { node, update, detail };
}
