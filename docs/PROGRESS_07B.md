# Phase 07b — 素材・CSS・共通表示部品
- Status: COMPLETE / fixture QA passed
- Date: 2026-12-05
- Branch: feature/atelier-implementation
- Baseline: 04c.6 blob a5b21b4bff3f110016295de6e5852dea30a98a98

## 実装
- 承認済み04c.6から壁、キャンバス質感、紙、本人アイコン、額縁のWebP 5点をそのまま抽出。画像の加工・再生成は行わず、ASSET_MANIFEST.jsonに寸法・SHA-256・抽出元を記録。Viteによる再埋め込みを無効化。
- CSSはtokens/base/room/header/artwork/navigation/caption/footerに分割し、B案のみの有効な構図・レスポンシブ・状態スタイルへ整理。比較用メニュー、他案のCSS、過去の上書きは本番用部品に持ち込まない。
- 共通部品を型付き入力＋コールバックで分離。Roomは組み立てと更新を担当、各部品は他部品の状態・DOM・storageに直接依存しない。主要処理ブロックに日本語コメント。展示カードの単一ボタン、矢印の押下感、フォーカス、画像エラー時代替表示を実装。
- 07bのfixtureホストのみ仮展示切替・詳細/LINK/案内の操作通知を扱う。本番controller、入口、初回案内、詳細モーダル、LINKは07c/d。fixtureは公開禁止。
- check:assets、check:architecture、HTTP E2E、基準モックとの視覚比較をQAに追加。依存検査は現行部品のimport契約と直接storage/HTML挿入に限定し、将来の全依存グラフ検査ではない。

## 手元検証
- TypeScriptグローバルコンパイラで型検査（Viteの型は局所代替宣言を使用、正式なnpm環境とは区別）。
- Chromium（直接HTMLレンダー、DPR1）で6代表条件＋999/1000/1001pxの9条件を比較。9主要領域の位置・寸法の最大差0px。16/255を超えるRGB差の画素率0.040〜0.243%。外部SVG化による微小な描画差を許容し、比較ゲートを0.5%以内・寸法差1px以内に設定。基準と候補は同じfixture、ブラウザ、サイズで比較。
- 画像ハッシュ5/5、部品境界7/7、展示切替・キーボードからの詳細イベント、ページエラーなしを確認。
- [CI run 4](https://github.com/airship10may/profile-terawataru/actions/runs/47501819896) 全ステップ成功。検証済みcommit e3321ed4cdf97c98b4c9d9933fa13f3dd48a9e0b。npm ci、型検査、素材5/5、依存方向7/7、単体8/8、Vite build、HTTP E2E 3/3（画像取得失敗含む）、視覚15/15（基準6＋比較9）、公開拒否が成功。比較9条件で寸法差0px、RGB差画素率0.065〜0.244%、閾値0.5%以内。手元差分の変化画素は全9条件で額縁矩形内のみ。CI証跡 artifact 15924639400。

## 残作業
07c：状態、非反復Entrance、案内、localStorage。07d：実展示ナビ・詳細/LINKモーダル。07e：本番原稿・絵画・OGP。07f以降：統合・独立レビュー・公開。V2/V3、WebKit/Firefox、実機、アクセシビリティと性能の最終評価は未実施。
