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
  const advance=button('next','次へ',onNext);advance.id='advance';advance.textContent='次へ →';
  actions.append(skip,advance);dialogue.append(title,stack,actions);const group=element('div','welcome-group');group.append(avatar,dialogue);node.append(spotlight,group);
  const compact=window.matchMedia('(max-width:480px) and (orientation:portrait), (max-width:999px) and (max-height:520px) and (orientation:landscape)');
  const bottom=window.matchMedia('(max-width:480px) and (orientation:portrait), (min-width:1000px) and (min-height:521px)');
  let current:WelcomeStep|undefined,lastStep=false;
  const message=(step:WelcomeStep)=>compact.matches?(step.mobileMessage??step.message):step.message;
  function syncLayout(){
    // 非表示化するとブラウザが即座にフォーカスを解除するため、先に次へへ移す。
    if(compact.matches&&document.activeElement===skip)advance.focus({preventScroll:true});
    node.classList.toggle('compact-guide',compact.matches);skip.hidden=compact.matches;
    // 見た目だけを切り替え、同じネイティブボタンがカード全面の操作・キーボード・読み上げを担う。
    const label=lastStep?'展示へ':'次へ';
    const visible=compact.matches?'▷':label+' →';
    if(advance.textContent!==visible)advance.textContent=visible;
    advance.setAttribute('aria-label',label);
    steps.forEach((step,i)=>{const value=message(step);if(measures[i]!.textContent!==value)measures[i]!.textContent=value;});
    if(current){const value=message(current);if(speech.textContent!==value)speech.textContent=value;}
  }
  syncLayout();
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
    // 縦スマホと通常PCは展示を動かさない。横向き・中間幅のみ従来の退避を維持。
    if(bottom.matches){if(origin!==undefined&&Math.abs(window.scrollY-origin)>1)window.scrollTo(0,origin);draw();return;}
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
  function resize(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{syncLayout();position();});}
  const observer=new ResizeObserver(resize);
  function update(step:WelcomeStep,last:boolean,nextTarget?:HTMLElement){
    if(origin===undefined){origin=window.scrollY;window.addEventListener('resize',resize);compact.addEventListener('change',resize);bottom.addEventListener('change',resize);window.addEventListener('scroll',schedule,{passive:true});window.visualViewport?.addEventListener('resize',resize);observer.observe(dialogue);}
    if(target)observer.unobserve(target);
    current=step;lastStep=last;syncLayout();dialogue.scrollTop=0;
    node.dataset.spotlight=step.spotlight??'none';target=nextTarget;
    if(target){observer.observe(target);position();}
    else{spotlight.hidden=true;node.classList.remove('has-spotlight');window.scrollTo(0,origin);}
  }
  function stop(){
    cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('resize',resize);compact.removeEventListener('change',resize);bottom.removeEventListener('change',resize);window.removeEventListener('scroll',schedule);window.visualViewport?.removeEventListener('resize',resize);
    if(origin!==undefined)window.scrollTo(0,origin);
    origin=undefined;target=undefined;current=undefined;lastStep=false;spotlight.hidden=true;node.classList.remove('has-spotlight');delete node.dataset.spotlight;
  }
  return {node,advance,update,stop};
}
