// 背景の操作遮断、フォーカス循環、Escape、スクロール制御を一箇所で管理する。
export function createLayerFocus(base:HTMLElement){
  let layer:HTMLElement|undefined;let onEscape:(()=>void)|undefined;
  let priorOverflow:string|undefined;
  function keydown(event:KeyboardEvent){
    if(!layer)return;
    if(event.key==='Escape'){event.preventDefault();onEscape?.();return;}
    if(event.key!=='Tab')return;
    const controls=[...layer.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],summary,[tabindex="0"]')].filter(el=>!el.closest('[hidden]')&&el.getClientRects().length>0&&(!el.closest('details:not([open])')||el===el.closest('details:not([open])')?.querySelector('summary')));
    const first=controls[0],last=controls.at(-1);
    if(!first||!last){event.preventDefault();return;}
    if(!layer.contains(document.activeElement)|| (event.shiftKey&&document.activeElement===first)||(!event.shiftKey&&document.activeElement===last)){
      event.preventDefault();(event.shiftKey?last:first).focus({preventScroll:true});
    }
  }
  function open(next:HTMLElement,focus:HTMLElement,escape:()=>void){
    if(!layer){priorOverflow=document.body.style.overflow;document.body.style.overflow='hidden';document.addEventListener('keydown',keydown);}
    layer=next;onEscape=escape;base.inert=true;focus.focus({preventScroll:true});
  }
  function close(restore?:HTMLElement){
    layer=undefined;onEscape=undefined;base.inert=false;
    if(priorOverflow!==undefined){document.body.style.overflow=priorOverflow;priorOverflow=undefined;}
    document.removeEventListener('keydown',keydown);
    if(restore?.isConnected)restore.focus({preventScroll:true});
  }
  return {open,close};
}
