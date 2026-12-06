import { test,expect,type Page } from '@playwright/test';
import { applyMobileReference } from './mobile-reference';

// 演出時点・原稿・表示環境を揃え、入口と案内の移植差を測る。モックのみの反復は比較しない。
const sizes=[[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568]] as const;
async function freezeEntrance(page:Page){
  await page.evaluate(()=>{
    for(const el of document.querySelectorAll('#steps .step')){
      getComputedStyle(el).opacity;
      for(const animation of el.getAnimations()){animation.pause();animation.currentTime=3000;}
    }
    (document.activeElement as HTMLElement|null)?.blur();
  });
}
async function settle(page:Page){
  await page.evaluate(()=>document.fonts.ready);
  await expect.poll(()=>page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0))).toBe(true);
  await page.evaluate(()=>(document.activeElement as HTMLElement|null)?.blur());
  await page.mouse.move(0,0);
}
async function rects(page:Page,selectors:string[]){
  return page.evaluate(ss=>ss.map(s=>{const r=document.querySelector(s)!.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}),selectors);
}
async function pixelRatio(page:Page,a:string,b:string){
  return page.evaluate(async([a,b])=>{
    const pixels=async(png:string)=>{const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;const ctx=canvas.getContext('2d')!;ctx.drawImage(img,0,0);return ctx.getImageData(0,0,canvas.width,canvas.height).data;};
    const pa=await pixels(a),pb=await pixels(b);if(pa.length!==pb.length)throw Error('dimensions differ');let changed=0;
    for(let i=0;i<pa.length;i+=4)if(Math.max(Math.abs(pa[i]-pb[i]),Math.abs(pa[i+1]-pb[i+1]),Math.abs(pa[i+2]-pb[i+2]))>16)changed++;
    return changed/(pa.length/4);
  },[a,b]);
}
for(const [width,height] of sizes){
  test(`entrance/welcome parity ${width}x${height}`,async({page,context},info)=>{
    const baseline=await context.newPage();await baseline.setViewportSize({width,height});await page.setViewportSize({width,height});
    const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
    await baseline.goto('http://127.0.0.1:4174/baseline/atelier-04c6.html');
    await baseline.addStyleTag({content:'.lab{display:none!important}:root{--lab-height:0px!important}'});
    await applyMobileReference(baseline);
    await baseline.evaluate(()=>(window as unknown as {show:(s:string)=>void}).show('entrance'));
    await page.goto('./');await expect(page.locator('#enter')).toBeVisible();
    await page.locator('#privacy-room').evaluate(el=>el.style.display='none');
    await Promise.all([freezeEntrance(baseline),freezeEntrance(page)]);
    for(const state of ['entrance','welcome'] as const){
      if(state==='welcome'){
        await baseline.evaluate(()=>(window as unknown as {show:(s:string)=>void}).show('welcome'));
        // 旧案内の画像を履歴として保全し、変更した案内領域だけを独立した期待仕様に揃える。
        await info.attach('historical-welcome',{body:await baseline.screenshot({animations:'allow'}),contentType:'image/png'});
        await baseline.evaluate(()=>{
          const welcome=document.querySelector('#welcome')!,group=document.createElement('div');group.className='welcome-group';group.append(welcome.querySelector('.portrait')!,welcome.querySelector('.dialogue')!);welcome.append(group);
          const compact=innerWidth<=480&&innerHeight>=innerWidth||innerWidth<1000&&innerHeight<=520&&innerWidth>innerHeight;
          if(compact){welcome.classList.add('compact-guide');(welcome.querySelector('#skip') as HTMLElement).hidden=true;const a=welcome.querySelector('#advance')!;a.replaceChildren();const arrow=document.createElementNS('http://www.w3.org/2000/svg','svg');arrow.setAttribute('class','guide-arrow');arrow.setAttribute('viewBox','0 0 12 12');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d','M1 1 L11 6 L1 11 Z');p.setAttribute('fill','currentColor');arrow.append(p);a.append(arrow);}
          const p=document.querySelector('#speech')!,stack=document.createElement('div');stack.className='speech-stack';p.before(stack);
          const messages=compact?['ようこそ、仮の展示室へ。','額縁の解説ボードから詳しく読めます。','左右の矢印で展示を切り替えられます。']:['ようこそ、Atelierへ。ここは、てらわたるという人を知っていただくための場所です。','額縁の絵には、それぞれ異なるテーマがあります。展示の解説ボードから、詳しい紹介を読めます。','どうぞ、ご自由にご覧ください。左右の矢印で展示を切り替えられます。'];
          p.textContent=messages[0]!;
          for(const message of messages){
            const measure=document.createElement('p');measure.textContent=message;measure.style.visibility='hidden';stack.append(measure);
          }
          stack.append(p);
        });
        await baseline.addStyleTag({content:`
          #welcome{align-items:flex-end;padding-top:max(20px,env(safe-area-inset-top));padding-bottom:max(12px,env(safe-area-inset-bottom));overflow:hidden;}
          #welcome .portrait{align-self:flex-start;margin-top:8px;position:relative;z-index:1;}
          #welcome .dialogue{z-index:1;max-height:calc(100dvh - 40px - env(safe-area-inset-top) - env(safe-area-inset-bottom));}
          #welcome .speech-stack{display:grid;min-width:0;}
          #welcome .speech-stack p{grid-area:1/1;align-self:start;min-width:0;}
          #welcome .dialog-actions .next{min-width:min(100%,100px);}
          @media(max-width:480px) and (orientation:portrait){
            #welcome{padding:max(10px,env(safe-area-inset-top)) 12px 12px;gap:8px;}
            #welcome .portrait{width:44px;height:44px;}
            #welcome .dialogue{padding:12px;max-height:calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom));}
          }
          @media(max-height:520px) and (orientation:landscape){
            #welcome{padding:8px 16px max(8px,env(safe-area-inset-bottom));}
            #welcome .dialogue{padding:8px 16px;max-height:calc(100dvh - 16px);}
            #welcome .speech-stack p{margin:4px 0 6px;line-height:1.65;}
          }
          #welcome .welcome-group{display:flex;align-items:center;gap:12px;width:100%;min-width:0;max-height:100%;}
          #welcome .portrait{align-self:center;margin-top:0;}
          @media(min-width:1000px) and (min-height:521px){#welcome{align-items:flex-end;padding-bottom:max(28px,env(safe-area-inset-bottom));}#welcome .dialogue{width:min(540px,calc(50vw - 205px));}}
          #welcome.compact-guide .welcome-group{gap:8px;}
          #welcome.compact-guide .portrait{width:44px;height:44px;}
          #welcome.compact-guide .dialogue{display:grid;grid-template-rows:auto 1fr auto;min-height:112px;padding:10px 14px;row-gap:4px;}
          #welcome.compact-guide .dialogue strong{line-height:1.3;}
          #welcome.compact-guide .speech-stack p{margin:0;line-height:1.65;}
          #welcome.compact-guide .dialog-actions{min-height:16px;}
          #welcome.compact-guide .dialog-actions .next{position:absolute;inset:0;width:100%;height:100%;min-width:0;min-height:44px;max-width:none;display:flex;align-items:flex-end;justify-content:flex-end;padding:8px 12px;border-radius:2px;background:transparent;color:#244761;font-size:18px;line-height:1;touch-action:manipulation;z-index:1;}
          #welcome.compact-guide .guide-arrow{width:12px;height:12px;display:block;flex:none;color:#244761;} 
          #welcome #skip[hidden]{display:none!important;}
          @media(max-width:480px) and (orientation:portrait){#welcome{align-items:flex-end;padding:max(10px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));}}
          @media(max-width:999px) and (max-height:520px) and (orientation:landscape){#welcome.compact-guide .dialogue{max-height:calc(100dvh - 16px);}}
        `});
        if(await page.locator('#entrance').isVisible())await page.locator('#enter').click();
        await expect(page.locator('#welcome')).toBeVisible();
        await page.emulateMedia({reducedMotion:'reduce'});
      }
      await Promise.all([settle(baseline),settle(page)]);
      if(state==='entrance'){
        // Historical entrance parity excludes only the intentionally added sign;
        // the new sign has independent geometry/animation/browser tests.
        await info.attach('entrance-v2-counter',{body:await page.screenshot({animations:'allow'}),contentType:'image/png'});
        await page.locator('#counter').evaluate(el=>el.style.visibility='hidden');
      }
      const selectors=state==='entrance'?['#entrance','.trail','.enter','.entrance-label']:['#welcome','.portrait','.dialogue','#speech','.dialog-actions'];
      const [ar,br]=await Promise.all([rects(baseline,selectors),rects(page,selectors)]);
      const delta=Math.max(...ar.flatMap((r,i)=>r.map((v,j)=>Math.abs(v-br[i][j]))));
      const a=await baseline.screenshot({animations:'allow'}),b=await page.screenshot({animations:'allow'});
      const ratio=await pixelRatio(page,a.toString('base64'),b.toString('base64'));
      console.log(`${state} ${width}x${height} max delta=${delta.toFixed(3)}px changed=${(ratio*100).toFixed(3)}%`);
      await info.attach(state+'-comparison',{body:JSON.stringify({state,width,height,delta,ratio},null,2),contentType:'application/json'});
      if(width===1440||width===390||delta>1||ratio>.005){
        await info.attach(state+'-baseline',{body:a,contentType:'image/png'});
        await info.attach(state+'-candidate',{body:b,contentType:'image/png'});
      }
      if(state==='entrance')await page.locator('#counter').evaluate(el=>el.style.removeProperty('visibility'));
      expect(delta).toBeLessThanOrEqual(1);expect(ratio).toBeLessThanOrEqual(.005);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    expect(errors).toEqual([]);await baseline.close();
  });
}
