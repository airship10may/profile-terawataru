import { mountAtelier } from '../../src/app/controller';
import { createWelcomeStorage } from '../../src/app/storage';
import { fixtureAppearance,fixtureExhibits,fixtureWelcome,fixtureLinks,stressExhibit } from './site';

// 検証用の条件切替はfixtureのみ。本番の入口やデータには混入させない。
export function mountFixture(root:HTMLElement){
  const mode=new URLSearchParams(location.search).get('fixture');
  const exhibits=mode==='single'?[stressExhibit]:fixtureExhibits;
  const mounted=mountAtelier(root,{
    appearance:fixtureAppearance,exhibits,welcomeName:'てらわたる',welcomeSteps:fixtureWelcome,
    storage:createWelcomeStorage(()=>window.localStorage),fixtureLabel:'DESIGN PROTOTYPE / 仮展示',
    links:mode==='single'?[]:fixtureLinks,
  });
  // Explicit synthetic hook, compiled out of public builds.
  if(mode==='counter')Object.assign(window,{__fixtureCounter:mounted.setCounter});
  return mounted;
}
