import type { Exhibit, RoomAppearance, ExternalLink,WelcomeStep } from '../../src/content/types';
import portrait from '../../src/assets/portrait.webp';
import frame from '../../src/assets/frame.webp';
import artwork from './artwork.svg';
import artworkAlt from './artwork-alt.svg';

// 04c.6の仮展示と同じ入力を使い、デザインの移植差だけを計測する。
// ここに実原稿を入れない。07eの公開データとは入口を分ける。
export const fixtureAppearance: RoomAppearance = { brand: 'Atelier', portrait: { src: portrait, alt: 'てらわたる' }, frame };
export const fixtureExhibits: readonly Exhibit[] = [
  ['私について','一人の人間をかたちづくるもの。'],
  ['文章','言葉を通じて知る。'], ['制作','つくることの記録。'],
  ['偏愛','関心をたどる。'], ['近況','最近の活動。'],
].map<Exhibit>(([title, lead], index) => ({ id: `fixture-${index + 1}`, title: title!, lead: lead!, artwork: { src: index%2?artworkAlt:artwork, alt: index%2?'円と青い平面の試作用の絵':'青い地平と白い扉を描いた試作用の絵' }, body:[{kind:'paragraph',content:[lead!+' 本文・活動へのリンクを掲載する展示です。']}], sections:index===0?[{title:'職歴',body:[{kind:'paragraph',content:['公開承認済みの職歴を記載する予定です。']}]},{title:'趣味・関心',body:[{kind:'paragraph',content:['公開承認済みの趣味や関心領域を記載する予定です。']}]}]:[{title:'検証用の詳細',body:[{kind:'paragraph',content:['架空の補足説明。']}]}],links:index===1?[{label:'検証用リンク',url:'https://example.org/'}]:[] }));

// 基準モックの仮案内。本人の確定原稿ではない。
export const fixtureWelcome:readonly WelcomeStep[] = [{message:'ようこそ、Atelierへ。ここは、てらわたるという人を知っていただくための場所です。',mobileMessage:'ようこそ、仮の展示室へ。'},{message:'額縁の絵には、それぞれ異なるテーマがあります。展示の解説ボードから、詳しい紹介を読めます。',mobileMessage:'額縁の解説ボードから詳しく読めます。',spotlight:'caption'},{message:'どうぞ、ご自由にご覧ください。左右の矢印で展示を切り替えられます。',mobileMessage:'左右の矢印で展示を切り替えられます。',spotlight:'navigation'}];

export const fixtureLinks:readonly ExternalLink[]=[{label:'note',url:'https://example.com/',icon:'article'},{label:'X',url:'https://example.org/',icon:'message'}];
export const stressExhibit:Exhibit={
  id:'fixture-stress',title:'長い展示タイトルの検証用テキスト'.repeat(2),lead:'長い紹介文の検証。'.repeat(10),
  artwork:{src:artwork,alt:'検証用の絵'},
  body:[{kind:'paragraph',content:[{kind:'strong',text:'強調'},'、',{kind:'em',text:'斜体'},'、<script>not executable</script>、',{kind:'link',text:'無効リンク',url:'javascript:alert(1)'}]},
    {kind:'heading',content:['見出し']},{kind:'list',ordered:true,items:[['項目1'],['項目2']]},
    ...Array.from({length:16},()=>({kind:'paragraph' as const,content:['長文検証。'.repeat(25)]}))],
  sections:[{title:'折りたたみ長文',body:[{kind:'paragraph',content:['検証用の詳細。'.repeat(100)]}]}],
  links:[{label:'不正URL',url:'javascript:alert(1)'}],
};
