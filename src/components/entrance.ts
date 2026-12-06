import { button,element } from './dom';
import { footsteps,ENTRANCE_FALLBACK_MS,REDUCED_ENTRANCE_MS,ENTRANCE_FADE_MS,ENTRANCE_FADE_FALLBACK_MS } from '../content/walking';

// 入室演出だけを担当。完了・スキップを一度だけ通知し、タイマーとイベントを解除する。
export function createEntrance(onEnter:()=>void,onFade:()=>void){
  const node=element('div','layer entrance');node.id='entrance';node.hidden=true;node.style.setProperty('--entrance-fade-duration',ENTRANCE_FADE_MS+'ms');
  node.setAttribute('role','dialog');node.setAttribute('aria-modal','true');node.setAttribute('aria-label','Atelierへの入口');
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');svg.classList.add('trail');svg.setAttribute('viewBox','0 0 160 500');svg.setAttribute('aria-hidden','true');
  const defs=document.createElementNS(ns,'defs');const shoe=document.createElementNS(ns,'g');shoe.id='shoe';shoe.setAttribute('fill','currentColor');
  for(const d of ['M-6.6-9.5C-9.5-15-8-23.8-3-26C1.2-28.5 7.4-25.9 8.2-20C8.9-15.5 5.9-11.1 4-7.2L3.3-3.4L-4.9-3.6Z','M-4.9 1.2Q0 .4 4.5 1.7L4.4 8.8Q.1 12-4.8 9Z']){
    const path=document.createElementNS(ns,'path');path.setAttribute('d',d);shoe.append(path);
  }
  defs.append(shoe);const steps=document.createElementNS(ns,'g');steps.id='steps';
  for(const step of footsteps){
    const group=document.createElementNS(ns,'g');group.classList.add('step');group.dataset.side=step.side;
    group.style.setProperty('--start',step.start+'s');group.style.setProperty('--end',step.end+'s');
    const use=document.createElementNS(ns,'use');use.setAttribute('href','#shoe');
    use.setAttribute('transform',`translate(${step.x} ${step.y}) rotate(${step.angle}) scale(${step.side==='left'?1:-1} 1)`);
    group.append(use);steps.append(group);
  }
  svg.append(defs,steps);
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let phase:'idle'|'walking'|'fading'|'finished'='idle';let timer:number|undefined;
  function stop(){
    phase='finished';window.clearTimeout(timer);timer=undefined;
    steps.removeEventListener('animationend',onAnimationEnd);node.removeEventListener('animationend',onFadeEnd);motion.removeEventListener('change',onMotionChange);
    node.classList.remove('is-fading');
  }
  function finish(){if(phase!=='walking'&&phase!=='fading')return;stop();onEnter();}
  function beginFade(){
    if(phase!=='walking')return;
    if(motion.matches){finish();return;}
    phase='fading';window.clearTimeout(timer);
    // 入口は最前面のまま。背面の入室先を描画してからクロスフェードする。
    node.classList.add('is-fading');onFade();
    timer=window.setTimeout(finish,ENTRANCE_FADE_FALLBACK_MS);
  }
  function onAnimationEnd(event:Event){
    const animation=event as AnimationEvent;
    if(animation.animationName==='walk-out'&&animation.target===steps.lastElementChild)beginFade();
  }
  function onFadeEnd(event:Event){
    const animation=event as AnimationEvent;
    if(phase==='fading'&&animation.target===node&&animation.animationName==='entrance-fade')finish();
  }
  function onMotionChange(event:MediaQueryListEvent){if(event.matches)finish();}
  const enter=button('enter','入室する',finish);enter.id='enter';enter.textContent='入室する →';
  node.append(element('span','entrance-label','Atelier'),svg,enter);
  function start(){
    if(phase!=='idle')return;phase='walking';
    steps.addEventListener('animationend',onAnimationEnd);node.addEventListener('animationend',onFadeEnd);motion.addEventListener('change',onMotionChange);
    // 最後の消失イベントが通常経路。CSS停止・イベント欠落時も予備タイマーで入室する。
    timer=motion.matches?window.setTimeout(finish,REDUCED_ENTRANCE_MS):window.setTimeout(beginFade,ENTRANCE_FALLBACK_MS);
    node.hidden=false;
  }
  return {node,enter,start,stop,skip:finish};
}
