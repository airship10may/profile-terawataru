import { button, element, icon } from './dom';

// 展示室の補助導線。fixtureラベルは公開サイトには含まれない。
export function createFooter(onGuide:()=>void,onPrivacy:()=>void,label=''){
  const node=element('footer','foot');
  const left=element('span','foot-left');
  const privacy=button('privacy-trigger','Privacy',onPrivacy);privacy.id='privacy-room';privacy.setAttribute('aria-haspopup','dialog');
  privacy.append(icon('shield'),element('span','','Privacy'));
  left.append(privacy);if(label)left.append(element('span','fixture-footer-label',label));
  const guide=button('','案内をもう一度',onGuide);guide.id='guide';guide.textContent='案内をもう一度';
  node.append(left,guide);
  return {node,guide,privacy};
}
