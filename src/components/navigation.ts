import { button, element, icon } from './dom';

// 表示位置と端点の無効状態は親から受け取る。展示の選択そのものは親が管理する。
export function createNavigation(onPrev: () => void, onNext: () => void) {
  const node = element('nav', 'nav'); node.setAttribute('aria-label','展示の切り替え');
  // 押下の余韻は部品自身で管理し、破棄時にタイマーを解除する。
  const timers = new Map<HTMLButtonElement, number>();
  function press(node: HTMLButtonElement, action: () => void) {
    window.clearTimeout(timers.get(node));
    node.classList.add('is-pressed');
    action();
    timers.set(node, window.setTimeout(() => { node.classList.remove('is-pressed'); timers.delete(node); }, 160));
  }
  const prev = button('', '前の展示', () => press(prev, onPrev)); prev.id = 'prev'; prev.append(icon('prev'));
  const next = button('', '次の展示', () => press(next, onNext)); next.id = 'next'; next.append(icon('next'));
  const index = element('span', 'index'); index.id = 'index'; index.setAttribute('aria-live','polite');
  node.append(prev, index, next);
  const update = (position: string, canPrev: boolean, canNext: boolean) => {
    index.textContent = position; prev.disabled = !canPrev; next.disabled = !canNext;
  };
  const destroy = () => { for (const [node, timer] of timers) { window.clearTimeout(timer); node.classList.remove('is-pressed'); } timers.clear(); };
  return { node, update, destroy };
}
