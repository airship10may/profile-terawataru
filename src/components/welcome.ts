import type { Artwork,WelcomeStep } from '../content/types';
import { button,element } from './dom';

// 案内の文字・紙面・視覚誘導だけを管理する。背景操作の遮断と状態は親の責務。
export function createWelcome(portrait:Artwork,name:string,steps:readonly WelcomeStep[],onNext:()=>void,onSkip:()=>void){
  const node=element('div','layer welcome');node.id='welcome';node.hidden=true;
  node.setAttribute('role','dialog');node.setAttribute('aria-modal','true');node.setAttribute('aria-labelledby','welcome-name');node.setAttribute('aria-describedby','speech');
  const spotlight=element('div','welcome-spotlight');spotlight.hidden=true;spotlight.setAttribute('aria-hidden','true');
  const avatar=element('div','portrait');const img=element('img');img.src=portrait.src;img.alt=portrait.alt;avatar.append(img);
  const dialogue=element('div','dialogue');const title=element('strong','',name);title.id='welcome-name';
  const stack=element('div','speech-stack');const speech=element('p');speech.id='speech';speech.setAttribute('aria-live','polite');
  // 全文を同一のグリッドセルで測る。最大の自然な行高を全ステップで共有し、拡大文字にも追従する。
  const measures=steps.map(step=>{const measure=element('p','speech-measure',step.message);measure.setAttribute('aria-hidden','true');stack.append(measure);return measure;});
  stack.append(speech);
  const actions=element('div','dialog-actions');
  const skip=button('','案内をスキップ',onSkip);skip.id='skip';skip.textContent='案内をスキップ';
  const advance=button('next','次へ',onNext);advance.id='advance';
  const advanceLabel=element('span','advance-label','次へ →');
  const ns='http://www.w3.org/2000/svg',arrow=document.createElementNS(ns,'svg');
  arrow.classList.add('guide-arrow');arrow.setAttribute('viewBox','0 0 12 12');arrow.setAttribute('aria-hidden','true');
  const path=document.createElementNS(ns,'path');path.setAttribute('d','M1 1 L11 6 L1 11 Z');path.setAttribute('fill','currentColor');arrow.append(path);
  advance.append(advanceLabel,arrow);
  actions.append(skip,advance);dialogue.append(title,stack,actions);const group=element('div','welcome-group');group.append(avatar,dialogue);node.append(spotlight,group);
  const compact=window.matchMedia('(max-width:480px) and (orientation:portrait), (max-width:999px) and (max-height:520px) and (orientation:landscape)');
  let current:WelcomeStep|undefined,lastStep=false;
  const message=(step:WelcomeStep)=>compact.matches?(step.mobileMessage??step.message):step.message;
  function syncLayout(){
    // 非表示化するとブラウザが即座にフォーカスを解除するため、先に次へへ移す。
    if(compact.matches&&document.activeElement===skip)advance.focus({preventScroll:true});
    node.classList.toggle('compact-guide',compact.matches);skip.hidden=compact.matches;
    // 見た目だけを切り替え、同じネイティブボタンがカード全面の操作・キーボード・読み上げを担う。
    const label=lastStep?'展示へ':'次へ';
    advanceLabel.hidden=compact.matches;arrow.toggleAttribute('hidden',!compact.matches);
    if(advanceLabel.textContent!==label+' →')advanceLabel.textContent=label+' →';
    advance.setAttribute('aria-label',label);
    steps.forEach((step,i)=>{const value=message(step);if(measures[i]!.textContent!==value)measures[i]!.textContent=value;});
    if(current){const value=message(current);if(speech.textContent!==value)speech.textContent=value;}
  }
  syncLayout();
  let target:HTMLElement|undefined,listening=false,frame=0;
  function draw(){
    if(!target||node.hidden)return;
    const box=target.getBoundingClientRect(),view=node.getBoundingClientRect();
    const left=Math.max(0,box.left-view.left-5),top=Math.max(0,box.top-view.top-5);
    const right=Math.min(view.width,box.right-view.left+5),bottom=Math.min(view.height,box.bottom-view.top+5);
    const visible=right>left&&bottom>top;
    spotlight.hidden=!visible;node.classList.toggle('has-spotlight',visible);
    if(visible)Object.assign(spotlight.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
  }
  function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);}
  function resize(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{syncLayout();draw();});}
  const observer=new ResizeObserver(resize);
  function update(step:WelcomeStep,last:boolean,nextTarget?:HTMLElement){
    if(!listening){listening=true;window.addEventListener('resize',resize);compact.addEventListener('change',resize);window.addEventListener('scroll',schedule,{passive:true});window.visualViewport?.addEventListener('resize',resize);observer.observe(dialogue);}
    if(target)observer.unobserve(target);
    current=step;lastStep=last;syncLayout();dialogue.scrollTop=0;
    node.dataset.spotlight=step.spotlight??'none';target=nextTarget;
    if(target){observer.observe(target);draw();}
    else{spotlight.hidden=true;node.classList.remove('has-spotlight');}
  }
  function stop(){
    cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',resize);compact.removeEventListener('change',resize);window.removeEventListener('scroll',schedule);window.visualViewport?.removeEventListener('resize',resize);
    listening=false;target=undefined;current=undefined;lastStep=false;spotlight.hidden=true;node.classList.remove('has-spotlight');delete node.dataset.spotlight;
  }
  return {node,advance,update,stop};
}
