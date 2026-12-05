import { createRoom, type RoomView } from '../../src/components/room';
import { displayNumber } from '../../src/app/display-number';
import { fixtureAppearance, fixtureExhibits } from './site';

// 07b専用の描画テスト用ホスト。実運用の状態遷移やモーダルは07c/dの責務。
export function mountFixture(root: HTMLElement) {
  let index = 0;
  function view(): RoomView {
    const exhibit = fixtureExhibits[index]!;
    return { exhibit, number: displayNumber(index), position: `${displayNumber(index)} / ${String(fixtureExhibits.length).padStart(2,'0')}`, canPrev: index > 0, canNext: index < fixtureExhibits.length - 1 };
  }
  const record = (action: string) => { root.dataset.lastAction = action; };
  const move = (delta: number) => { index = Math.max(0, Math.min(index + delta, fixtureExhibits.length - 1)); room.update(view()); };
  const room = createRoom(fixtureAppearance, view(), { onPrev: () => move(-1), onNext: () => move(1), onDetail: () => record('detail'), onLinks: () => record('links'), onGuide: () => record('guide') }, 'DESIGN PROTOTYPE / 仮展示');
  root.replaceChildren(room.node);
}
