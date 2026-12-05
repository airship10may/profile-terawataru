import { displayNumber } from './app/display-number';

// 07aの検証用起点。本番画面の実装は07b以降で置換する。
const root = document.querySelector<HTMLElement>('#app');
if (!root) throw new Error('Missing app root');
const heading = document.createElement('h1');
heading.textContent = 'Atelier — 開発基盤検証';
const status = document.createElement('p');
status.dataset.testid = 'fixture-status';
status.textContent = 'FIXTURE ' + displayNumber(0);
root.replaceChildren(heading, status);
