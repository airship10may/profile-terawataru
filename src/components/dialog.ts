import { button,element } from './dom';

// 詳細とLINKに共通の紙面・閉じる操作を提供。表示状態とフォーカスはcontrollerが統括する。
export function createPaperDialog(id:string,titleId:string,closeId:string,closeLabel:string,onClose:()=>void,variant=''){
  const node=element('div','layer modal-layer');node.id=id;node.hidden=true;
  node.setAttribute('role','dialog');node.setAttribute('aria-modal','true');node.setAttribute('aria-labelledby',titleId);
  const paper=element('article',variant?'paper '+variant:'paper');
  const header=element('div','paper-head');const title=element('h2');title.id=titleId;
  const close=button('close',closeLabel,onClose);close.id=closeId;close.textContent='×';
  const body=element('div','paper-body');body.tabIndex=0;
  header.append(title,close);paper.append(header,body);node.append(paper);
  // カード内から外へのドラッグ、内部操作、pointercancelでは閉じない。
  let outside=false;
  node.addEventListener('pointerdown',e=>{outside=e.target===node&&e.isPrimary&&e.button===0;});
  node.addEventListener('pointercancel',()=>{outside=false;});
  node.addEventListener('click',e=>{const dismiss=outside&&e.target===node;outside=false;if(dismiss)onClose();});
  function reset(){outside=false;body.scrollTop=0;}
  return {node,title,close,body,reset};
}
