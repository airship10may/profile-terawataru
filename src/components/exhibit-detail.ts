import type { Exhibit } from '../content/types';
import { createPaperDialog } from './dialog';
import { element } from './dom';
import { renderBlocks,renderRelatedLinks } from './rich-text';

// 展示の詳細を毎回入力から再構築。折りたたみは標準details、初期は閉じた状態。
export function createExhibitDetail(onClose:()=>void){
  const dialog=createPaperDialog('detailLayer','detailTitle','close','詳細を閉じる',onClose);
  function update(exhibit:Exhibit){
    dialog.title.textContent=exhibit.title;dialog.body.replaceChildren();
    renderBlocks(dialog.body,exhibit.body);
    if(exhibit.sections?.length){
      const sections=element('div','detail-sections');
      for(const section of exhibit.sections){
        const detail=element('details');const summary=element('summary','',section.title);
        const body=element('div','section-content');renderBlocks(body,section.body);
        detail.append(summary,body);sections.append(detail);
      }
      dialog.body.append(sections);
    }
    if(exhibit.links?.length){
      const rows=element('div','detail-sections related-links');
      const disclosure=element('details');
      const summary=element('summary','','関連リンク');
      const body=element('div','section-content');
      if(renderRelatedLinks(body,exhibit.links)>0){
        disclosure.append(summary,body);rows.append(disclosure);dialog.body.append(rows);
      }
    }
    if(exhibit.artwork.credit)dialog.body.append(element('p','paper-note',exhibit.artwork.credit));
    dialog.reset();
  }
  return {...dialog,update};
}
