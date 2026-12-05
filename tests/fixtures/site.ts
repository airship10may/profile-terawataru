import type { ExhibitSummary, RoomAppearance } from '../../src/content/types';
import portrait from '../../src/assets/portrait.webp';
import frame from '../../src/assets/frame.webp';
import artwork from './artwork.svg';

// 04c.6の仮展示と同じ入力を使い、デザインの移植差だけを計測する。
// ここに実原稿を入れない。07eの公開データとは入口を分ける。
export const fixtureAppearance: RoomAppearance = { brand: 'Atelier', portrait: { src: portrait, alt: 'てらわたる' }, frame };
export const fixtureExhibits: readonly ExhibitSummary[] = [
  ['私について','一人の人間をかたちづくるもの。'],
  ['文章','言葉を通じて知る。'], ['制作','つくることの記録。'],
  ['偏愛','関心をたどる。'], ['近況','最近の活動。'],
].map(([title, lead], index) => ({ id: `fixture-${index + 1}`, title: title!, lead: lead!, artwork: { src: artwork, alt: '青い地平と白い扉を描いた試作用の絵' } }));

// 基準モックの仮案内。本人の確定原稿ではない。
export const fixtureWelcome = ['ようこそ、Atelierへ。ここは、てらわたるという人を知っていただくための場所です。','額縁の絵には、それぞれ異なるテーマがあります。展示の解説ボードから、詳しい紹介を読めます。','どうぞ、ご自由にご覧ください。左右の矢印で展示を切り替えられます。'] as const;
