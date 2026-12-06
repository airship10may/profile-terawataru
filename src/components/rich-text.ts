import type { TextBlock,Inline,ExternalLink } from '../content/types';
import { safeExternalUrl } from '../content/links';
import { element,icon } from './dom';

// 原稿は構造化されたブロックだけを受け取る。文字列をHTMLとして解釈しない。
function appendInline(parent:HTMLElement,items:readonly Inline[]){
  for(const item of items){
    if(typeof item==='string'){parent.append(document.createTextNode(item));continue;}
    if(item.kind==='link'){
      const url=safeExternalUrl(item.url);
      if(!url){parent.append(document.createTextNode(item.text));continue;}
      parent.append(externalAnchor(url,item.text));continue;
    }
    parent.append(element(item.kind==='strong'?'strong':'em','',item.text));
  }
}
function externalAnchor(url:string,label:string){
  const a=element('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
  a.setAttribute('aria-label',label+'（新しいタブで開く）');return a;
}
export function renderBlocks(parent:HTMLElement,blocks:readonly TextBlock[]){
  for(const block of blocks){
    if(block.kind==='list'){
      const list=element(block.ordered?'ol':'ul');
      for(const item of block.items){const li=element('li');appendInline(li,item);list.append(li);}
      parent.append(list);
    }else if(block.kind==='table'){
      // 意味構造を維持した表。セルをテキストとして描画し、狭い画面でも折り返す。
      const table=element('table','content-table');const thead=element('thead');const row=element('tr');
      for(const value of block.headers){const cell=element('th','',value);cell.scope='col';row.append(cell);}
      thead.append(row);const tbody=element('tbody');
      for(const values of block.rows){
        const tr=element('tr');for(const [index,value] of values.entries()){
          if(index===0){const cell=element('th','',value);cell.scope='row';tr.append(cell);}
          else tr.append(element('td','',value));
        }
        tbody.append(tr);
      }
      table.append(thead,tbody);parent.append(table);
    }else{
      const node=element(block.kind==='heading'?'h3':'p');appendInline(node,block.content);parent.append(node);
    }
  }
}
// 共通LINKはラベル＋開く操作。展示固有リンクはタイトルそのものをアンカーにする。
export function renderLinkRows(parent:HTMLElement,links:readonly ExternalLink[]){
  let count=0;
  for(const item of links){
    const url=safeExternalUrl(item.url);if(!url||!item.label.trim())continue;
    const row=element('div','link-row');const name=element('div','link-name');
    const label=element('span','',item.label);
    if(item.icon){const mark=element('span','link-mark');mark.setAttribute('aria-hidden','true');mark.dataset.icon=item.icon;mark.append(icon(item.icon));name.append(mark);}
    name.append(label);if(item.note)name.append(element('small','',item.note));
    const anchor=externalAnchor(url,'開く');anchor.setAttribute('aria-label',item.label+'を開く（新しいタブ）');
    row.append(name,anchor);parent.append(row);count++;
  }
  return count;
}

// 展示の記事・制作物のリスト。安全なアンカー生成処理は共通LINKと共用する。
export function renderRelatedLinks(parent:HTMLElement,links:readonly ExternalLink[]){
  const list=element('ul','related-link-list');let count=0;
  for(const item of links){
    const url=safeExternalUrl(item.url);if(!url||!item.label.trim())continue;
    const li=element('li');li.append(externalAnchor(url,item.label));
    if(item.note)li.append(element('small','related-link-note',item.note));
    list.append(li);count++;
  }
  if(count)parent.append(list);
  return count;
}
