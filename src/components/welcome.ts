import type { Artwork } from '../content/types';
import { button,element } from './dom';

// 案内文と現在位置を入力で受け、進行とスキップを通知する。保存処理は持たない。
export function createWelcome(portrait:Artwork,name:string,onNext:()=>void,onSkip:()=>void){
  const node=element('div','layer welcome');node.id='welcome';node.hidden=true;
  node.setAttribute('role','dialog');node.setAttribute('aria-modal','true');node.setAttribute('aria-labelledby','welcome-name');node.setAttribute('aria-describedby','speech');
  const avatar=element('div','portrait');const img=element('img');img.src=portrait.src;img.alt=portrait.alt;avatar.append(img);
  const dialogue=element('div','dialogue');const title=element('strong','',name);title.id='welcome-name';
  const speech=element('p');speech.id='speech';speech.setAttribute('aria-live','polite');
  const actions=element('div','dialog-actions');
  const skip=button('','案内をスキップ',onSkip);skip.id='skip';skip.textContent='案内をスキップ';
  const advance=button('next','次へ',onNext);advance.id='advance';advance.textContent='次へ →';
  actions.append(skip,advance);dialogue.append(title,speech,actions);node.append(avatar,dialogue);
  function update(text:string,last:boolean){speech.textContent=text;advance.textContent=last?'展示へ →':'次へ →';advance.setAttribute('aria-label',last?'展示へ':'次へ');}
  return {node,advance,update};
}
