import manifest from '../content/public-site.json';
import type { PublicManifest } from '../content/public-site';
import portrait from '../assets/portrait.webp';
import frame from '../assets/frame.webp';
import { createWelcomeStorage } from './storage';
import { mountAtelier } from './controller';

// 本番入口にはfixtureの依存を持たせない。承認済みJSONの画像パスをPagesのbaseに合わせる。
export function mountPublic(root:HTMLElement){
  const record=manifest as PublicManifest;
  if(record.status!=='approved')throw new Error('Approved content is required');
  const data=record.content;
  return mountAtelier(root,{
    appearance:{brand:'Atelier',portrait:{src:portrait,alt:data.activityName},frame},
    exhibits:data.exhibits.map(exhibit=>({...exhibit,artwork:{...exhibit.artwork,src:import.meta.env.BASE_URL+exhibit.artwork.src}})),
    welcomeName:data.activityName,welcomeSteps:data.welcomeSteps,links:data.links,
    storage:createWelcomeStorage(()=>window.localStorage),
    // Release gate: deliberately OFF. No URL, localStorage or environment override.
    telemetry:{enabled:false,releaseId:''},
  });
}
