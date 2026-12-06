import { button,element } from './dom';
import { footsteps,ENTRANCE_FALLBACK_MS,REDUCED_ENTRANCE_MS,ENTRANCE_FADE_MS,ENTRANCE_FADE_FALLBACK_MS,COUNTER_ARRIVAL_MS,COUNTER_ROLL_MS } from '../content/walking';

export interface CounterValue {totalRegistrations:number;newRegistration:boolean}
const SEGMENTS=['M4 1H16L19 3 16 5H4L1 3Z','M17 6 20 3 22 6V14L20 16 17 13Z','M17 19 20 16 22 19V27L20 30 17 27Z','M4 28H16L19 30 16 32H4L1 30Z','M0 19 2 16 5 19V27L2 30 0 27Z','M0 6 2 3 5 6V13L2 16 0 14Z','M4 14H16L19 16 16 18H4L1 16Z'];
const DIGITS=['012345','12','01643','01236','5612','05623','056234','012','0123456','012356'];
const format=(n:number)=>String(n).padStart(4,'0');
function validCounter(x:CounterValue|null):x is CounterValue{
  return !!x&&Number.isSafeInteger(x.totalRegistrations)&&x.totalRegistrations>=1&&typeof x.newRegistration==='boolean';
}
// Paper and pins share the exhibition caption material, but this is not a button.
function createCounter(motion:MediaQueryList){
  const node=element('div','counter');node.id='counter';node.setAttribute('role','status');node.setAttribute('aria-live','polite');node.setAttribute('aria-atomic','true');
  const pins=['pin pin-l','pin pin-r'].map(name=>{const p=element('span',name);p.setAttribute('aria-hidden','true');return p});
  const label=element('span','counter-label','来訪者数');label.title='登録されたブラウザの累計。実人数ではありません。';
  const readout=element('div','counter-readout'),sr=element('span','counter-sr');sr.id='counter-number';
  const ns='http://www.w3.org/2000/svg';
  function svgNode<K extends keyof SVGElementTagNameMap>(tag:K,attrs:Record<string,string|number>={}){
    const n=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))n.setAttribute(key,String(value));return n;
  }
  const svg=svgNode('svg',{class:'counter-number',id:'counter-digits','aria-hidden':'true',preserveAspectRatio:'xMidYMid meet'});
  readout.append(sr,svg);node.append(...pins,label,readout);
  let shown='----',reserved=4,version=0,timer:number|undefined;
  function glyph(ch:string,y=0){
    const g=svgNode('g',{transform:'translate(0 '+y+')'});
    for(const index of (ch==='-'?'6':DIGITS[Number(ch)]!))g.append(svgNode('path',{d:SEGMENTS[Number(index)]!,fill:'currentColor'}));
    return g;
  }
  function render(next:string,animate=false,width=next.length){
    const generation=++version;window.clearTimeout(timer);timer=undefined;
    reserved=Math.max(4,width,next.length,animate?shown.length:0);
    const before=shown.padStart(reserved,' '),after=next.padStart(reserved,' ');
    svg.replaceChildren();svg.setAttribute('viewBox','0 0 '+(reserved*26-4)+' 34');svg.dataset.value=next;
    let first:SVGGElement|undefined;
    for(let i=0;i<reserved;i++){
      const a=before[i]!,b=after[i]!;
      const digit=svgNode('svg',{x:i*26,y:0,width:22,height:34,viewBox:'0 0 22 34',class:'counter-digit','data-digit':b});
      if(animate&&!motion.matches&&a!==b){
        const roll=svgNode('g',{class:'counter-roll'});
        if(a!==' ')roll.append(glyph(a));if(b!==' ')roll.append(glyph(b,34));
        digit.append(roll);first??=roll;
      }else if(b!==' ')digit.append(glyph(b));
      svg.append(digit);
    }
    shown=next;sr.textContent=next==='----'?'取得できません':next+'（登録ブラウザの累計。実人数ではありません）';
    if(first){
      const settle=()=>{if(generation===version)render(next,false,reserved)};
      first.addEventListener('animationend',settle,{once:true});
      timer=window.setTimeout(settle,COUNTER_ROLL_MS+100);
    }
  }
  render('----');
  return {node,render,stop(){++version;window.clearTimeout(timer);timer=undefined;if(svg.querySelector('.counter-roll'))render(shown,false,reserved)}};
}

// 入室演出と表示専用カウンターを担当。完了・スキップを一度だけ通知し、タイマーとイベントを解除する。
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
  const counter=createCounter(motion);
  let phase:'idle'|'walking'|'fading'|'finished'='idle';let timer:number|undefined,arrivalTimer:number|undefined;
  let startedAt=0,arrived=false,accepted:CounterValue|undefined,revoked=false;
  function arrive(){
    if(phase!=='walking'||arrived)return;
    arrived=true;window.clearTimeout(arrivalTimer);arrivalTimer=undefined;
    if(accepted)counter.render(format(accepted.totalRegistrations),accepted.newRegistration,format(accepted.totalRegistrations).length);
  }
  // Only a validated receipt delivered before the one-shot deadline may appear.
  // Null/invalid clears the display even during a roll; an invalidated receipt never reappears.
  function setCounter(value:CounterValue|null){
    if(phase==='finished')return;
    if(!validCounter(value)){
      if(accepted)revoked=true;accepted=undefined;counter.render('----');return;
    }
    if(phase!=='walking'||arrived||revoked||performance.now()-startedAt>=COUNTER_ARRIVAL_MS)return;
    if(accepted){if(accepted.totalRegistrations!==value.totalRegistrations||accepted.newRegistration!==value.newRegistration){revoked=true;accepted=undefined;counter.render('----')}return;}
    accepted={totalRegistrations:value.totalRegistrations,newRegistration:value.newRegistration};
    const final=format(value.totalRegistrations);
    counter.render(format(value.newRegistration&&!motion.matches?value.totalRegistrations-1:value.totalRegistrations),false,final.length);
  }
  function stop(){
    phase='finished';window.clearTimeout(timer);timer=undefined;window.clearTimeout(arrivalTimer);arrivalTimer=undefined;counter.stop();accepted=undefined;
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
    if(animation.target===steps.lastElementChild){if(animation.animationName==='walk-in')arrive();if(animation.animationName==='walk-out')beginFade();}
  }
  function onFadeEnd(event:Event){
    const animation=event as AnimationEvent;
    if(phase==='fading'&&animation.target===node&&animation.animationName==='entrance-fade')finish();
  }
  function onMotionChange(event:MediaQueryListEvent){if(event.matches){arrive();counter.stop();finish();}}
  const enter=button('enter','入室する',finish);enter.id='enter';enter.textContent='入室する →';
  node.append(element('span','entrance-label','Atelier'),svg,counter.node,enter);
  function start(){
    if(phase!=='idle')return;phase='walking';
    steps.addEventListener('animationend',onAnimationEnd);node.addEventListener('animationend',onFadeEnd);motion.addEventListener('change',onMotionChange);
    // 最後の消失イベントが通常経路。CSS停止・イベント欠落時も予備タイマーで入室する。
    timer=motion.matches?window.setTimeout(finish,REDUCED_ENTRANCE_MS):window.setTimeout(beginFade,ENTRANCE_FALLBACK_MS);
    startedAt=performance.now();node.hidden=false;
    if(!motion.matches)arrivalTimer=window.setTimeout(arrive,COUNTER_ARRIVAL_MS);
  }
  return {node,enter,start,stop,skip:finish,setCounter};
}
