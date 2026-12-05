import type { ExternalLink } from '../content/types';
import { createPaperDialog } from './dialog';
import { element } from './dom';
import { renderLinkRows } from './rich-text';

// 共通LINK。未入力のURLを公開せず、一覧が空でも閉じる操作を提供する。
export function createExternalLinks(onClose:()=>void){
  const dialog=createPaperDialog('linkLayer','linkTitle','closeLinks','リンク一覧を閉じる',onClose,'link-paper');
  dialog.title.textContent='LINK';
  function update(links:readonly ExternalLink[]){
    dialog.body.replaceChildren(element('p','','外部リンク'));
    const rows=element('div');rows.id='externalLinks';
    if(!renderLinkRows(rows,links))rows.append(element('p','paper-note','掲載中のリンクはありません。'));
    dialog.body.append(rows);dialog.reset();
  }
  return {...dialog,update};
}
