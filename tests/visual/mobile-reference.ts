import type { Page } from '@playwright/test';
// 初回モック原本は変更しない。M01/M10の意図したモバイル差分だけを期待値として独立に指定。
// 本番CSSの読み込み・候補の computed style の転写はしない。
export async function applyMobileReference(page:Page){
  await page.addStyleTag({content:`
    @media (max-width:480px) and (orientation:portrait){
      #room[data-theme=b]{min-height:100dvh;grid-template-rows:auto minmax(min-content,1fr) auto;}
      #room[data-theme=b]:after{background:radial-gradient(ellipse 55% 51% at 50% 13%,#ffe2aac9 0%,#e6d9be7a 34%,transparent 90%),radial-gradient(ellipse 90% 75% at 48% 48%,transparent 44%,#0a172c4a 100%);}
      #room[data-theme=b] .display{padding:8px 16px;row-gap:10px;}
      #room[data-theme=b] .sign{min-height:49px;padding:max(2px,env(safe-area-inset-top)) 16px 2px;}
      #room .sign .brand .mark{font-size:21px;}
      #room .sign .brand-avatar{width:30px;height:30px;}
      #room[data-theme=b] .caption-panel{padding:8px 20px 10px;row-gap:4px;}
      #room[data-theme=b] .art{width:min(78vw,340px,max(180px,calc(100svh - 390px - env(safe-area-inset-top) - env(safe-area-inset-bottom))));}
      #room .art .frame-asset{filter:brightness(1.10) saturate(.85);}
      #room .foot{padding-top:2px;}
    }`});
}
