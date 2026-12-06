import type { ExhibitSummary, RoomAppearance } from '../content/types';
import { createHeader } from './header';
import { createFramedArtwork } from './artwork';
import { createCaption } from './caption';
import { createNavigation } from './navigation';
import { createFooter } from './footer';
import { element } from './dom';

export interface RoomEvents {
  onPrev(): void; onNext(): void; onDetail(): void; onLinks(): void; onGuide(): void; onPrivacy(): void;
}
export interface RoomView {
  exhibit: ExhibitSummary; number: string; position: string; canPrev: boolean; canNext: boolean;
}
// 組み立てと描画の同期のみ。各子部品は他部品のDOMや状態を参照しない。
export function createRoom(appearance: RoomAppearance, initial: RoomView, events: RoomEvents, fixtureLabel = '', titles: readonly string[] = [initial.exhibit.title]) {
  const node = element('main', 'room'); node.id = 'room';
  const base = element('div', 'room-base'); base.id = 'base';
  const display = element('section', 'display'); display.setAttribute('aria-label','展示');
  const artwork = createFramedArtwork(appearance.frame, initial.exhibit.artwork);
  const caption = createCaption(events.onDetail, titles);
  const navigation = createNavigation(events.onPrev, events.onNext);
  display.append(artwork.node, navigation.node, caption.node);
  const footer = createFooter(events.onGuide, events.onPrivacy, fixtureLabel);
  const header=createHeader(appearance, events.onLinks);
  base.append(header.node, display, footer.node);
  node.append(base);
  function update(view: RoomView) {
    artwork.update(view.exhibit.artwork); caption.update(view.exhibit, view.number);
    navigation.update(view.position, view.canPrev, view.canNext);
  }
  update(initial);
  return { node, base, spotlightTargets:{caption:caption.node,navigation:navigation.node}, detailTrigger: caption.detail, guideTrigger: footer.guide, privacyTrigger:footer.privacy, linkTrigger:header.links, update, destroy: navigation.destroy };
}
