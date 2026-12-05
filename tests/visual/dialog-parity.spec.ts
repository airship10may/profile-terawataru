import { test,expect,type Page } from '@playwright/test';

// 04c.6の紙面と同じ入力で比較する。旧モックの注意書きと未設定URLだけを現fixtureに揃える。
const sizes=[[1440,900],[1024,768],[768,1024],[844,390],[390,844],[320,568]] as const;
async function settle(page:Page){
  await page.evaluate(()=>document.fonts.ready);
  await expect.poll(()=>page.evaluate(()=>[...document.images].every(i=>i.complete&&i.naturalWidth>0))).toBe(true);
  await page.evaluate(()=>{(document.activeElement as HTMLElement|null)?.blur();window.scrollTo(0,0);});
  await page.mouse.move(0,0);await page.waitForTimeout(250);
}
async function rects(page:Page,layer:string){
  return page.evaluate(id=>['.paper','.paper-head','.paper-body','.close'].map(s=>{const r=document.querySelector(id+' '+s)!.getBoundingClientRect();return [r.x,r.y,r.width,r.height];}),layer);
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
  test(`dialog parity ${width}x${height}`,async({page,context},info)=>{
    const baseline=await context.newPage();await baseline.setViewportSize({width,height});await page.setViewportSize({width,height});
    const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
    await baseline.goto('http://127.0.0.1:4174/baseline/atelier-04c6.html');
    await baseline.addStyleTag({content:'.lab{display:none!important}:root{--lab-height:0px!important}'});
    await baseline.evaluate(()=>(window as unknown as {show:(s:string)=>void}).show('room'));
    await page.goto('./');await page.locator('#enter').click();await page.locator('#skip').click();
    for(const [state,trigger,layer] of [['detail','#detail','#detailLayer'],['links','#connect','#linkLayer']] as const){
      await baseline.evaluate(s=>(window as unknown as {show:(s:string)=>void}).show(s),state);
      await baseline.evaluate(({state,layer})=>{
        const root=document.querySelector(layer)!;root.querySelector('.paper-note')?.remove();
        if(state==='links'){
          const urls=['https://example.com/','https://example.org/'];
          root.querySelectorAll('.link-row small').forEach((small,i)=>{const a=document.createElement('a');a.href=urls[i];a.textContent='開く ↗';small.replaceWith(a);});
        }
      },{state,layer});
      // レンダー比較では背景スクロール位置を固定。実操作はE2Eで別途検証する。
      await page.locator(trigger).evaluate((b:HTMLButtonElement)=>b.click());
      await expect(page.locator(layer)).toBeVisible();
      await Promise.all([settle(baseline),settle(page)]);
      const [ar,br]=await Promise.all([rects(baseline,layer),rects(page,layer)]);
      const delta=Math.max(...ar.flatMap((r,i)=>r.map((v,j)=>Math.abs(v-br[i][j]))));
      const a=await baseline.screenshot({animations:'disabled'}),b=await page.screenshot({animations:'disabled'});
      const ratio=await pixelRatio(page,a.toString('base64'),b.toString('base64'));
      console.log(`${state} ${width}x${height} max delta=${delta.toFixed(3)}px changed=${(ratio*100).toFixed(3)}%`);
      await info.attach(state+'-comparison',{body:JSON.stringify({state,width,height,delta,ratio},null,2),contentType:'application/json'});
      if(width===1440||width===390||delta>1||ratio>.005){
        await info.attach(state+'-baseline',{body:a,contentType:'image/png'});await info.attach(state+'-candidate',{body:b,contentType:'image/png'});
      }
      expect(delta).toBeLessThanOrEqual(1);expect(ratio).toBeLessThanOrEqual(.005);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.keyboard.press('Escape');await expect(page.locator(layer)).toBeHidden();
    }
    expect(errors).toEqual([]);await baseline.close();
  });
}
