import { mountAtelier } from '../../src/app/controller';
import { createWelcomeStorage } from '../../src/app/storage';
import { fixtureAppearance,fixtureExhibits,fixtureWelcome } from './site';

// fixtureの入力だけを渡す。本番相当の状態・入室・案内処理はsrc側で実行する。
export function mountFixture(root:HTMLElement){
  const record=(action:string)=>{root.dataset.lastAction=action;};
  return mountAtelier(root,{
    appearance:fixtureAppearance,exhibits:fixtureExhibits,welcomeName:'てらわたる',welcomeSteps:fixtureWelcome,
    storage:createWelcomeStorage(()=>window.localStorage),fixtureLabel:'DESIGN PROTOTYPE / 仮展示',
    onDetail:()=>record('detail'),onLinks:()=>record('links'),onGuide:()=>record('guide'),
  });
}
