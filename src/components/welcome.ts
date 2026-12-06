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
  for(const step of steps){const measure=element('p','speech-measure',step.message);measure.setAttribute('aria-hidden','true');stack.append(measure);}
  stack.append(speech);
  const actions=element('div','dialog-actions');
  const skip=button('','案内をスキップ',onSkip);skip.id='skip';skip.textContent='案内をスキップ';
  const advance=button('next','次へ',onNext);advance.id='advance';advance.textContent='次へ →';
  actions.append(skip,advance);dialogue.append(title,stack,actions);node.append(spotlight,avatar,dialogue);
  let target:HTMLElement|undefined,origin:number|undefined,frame=0;
  function draw(){
    if(!target||node.hidden)return;
    const box=target.getBoundingClientRect(),view=node.getBoundingClientRect();
    const left=Math.max(0,box.left-view.left-5),top=Math.max(0,box.top-view.top-5);
    const right=Math.min(view.width,box.right-view.left+5),bottom=Math.min(view.height,box.bottom-view.top+5);
    const visible=right>left&&bottom>top;
    spotlight.hidden=!visible;node.classList.toggle('has-spotlight',visible);
    if(visible)Object.assign(spotlight.style,{left:left+'px',top:top+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
  }
  function position(){
    if(!target||node.hidden)return;
    const box=target.getBoundingClientRect(),card=dialogue.getBoundingClientRect(),view=node.getBoundingClientRect();
    // 横向き・低い画面では必要な分だけ背面を移動。案内終了後は元のスクロール位置へ復帰。
    const topLimit=box.left<card.right&&box.right>card.left?card.bottom+7:view.top+7;
    const minimum=window.scrollY+box.bottom-view.bottom+7;
    const maximum=window.scrollY+box.top-topLimit;
    // 通常時は対象全体が収まる範囲内で最小限移動。極端な文字拡大では下端を優先し往復を防ぐ。
    const desired=Math.max(0,minimum<=maximum?Math.min(maximum,Math.max(minimum,window.scrollY)):minimum);
    if(Math.abs(desired-window.scrollY)>1)window.scrollTo(0,desired);
    draw();
  }
  function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);}
  function resize(){cancelAnimationFrame(frame);frame=requestAnimationFrame(position);}
  const observer=new ResizeObserver(resize);
  function update(step:WelcomeStep,last:boolean,nextTarget?:HTMLElement){
    if(origin===undefined){origin=window.scrollY;window.addEventListener('resize',resize);window.addEventListener('scroll',schedule,{passive:true});window.visualViewport?.addEventListener('resize',resize);observer.observe(dialogue);}
    if(target)observer.unobserve(target);
    speech.textContent=step.message;advance.textContent=last?'展示へ →':'次へ →';advance.setAttribute('aria-label',last?'展示へ':'次へ');dialogue.scrollTop=0;
    node.dataset.spotlight=step.spotlight??'none';target=nextTarget;
    if(target){observer.observe(target);position();}
    else{spotlight.hidden=true;node.classList.remove('has-spotlight');window.scrollTo(0,origin);}
  }
  function stop(){
    cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',resize);window.removeEventListener('scroll',schedule);window.visualViewport?.removeEventListener('resize',resize);
    if(origin!==undefined)window.scrollTo(0,origin);
    origin=undefined;target=undefined;spotlight.hidden=true;node.classList.remove('has-spotlight');delete node.dataset.spotlight;
  }
  return {node,advance,update,stop};
}
