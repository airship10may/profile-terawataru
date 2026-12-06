# Atelier v1.1.0 — 保守開発計画・影響分析
- Date: 2026-12-06 JST
- Status: 00/01/02/03 COMPLETE / 03b COMPLETE / 03c COMPLETE / 04 COMPLETE / 06 COMPLETE (automated QA / self review) / 07 APPROVED FOR RELEASE PREPARATION; DEPLOY HOLD (exact main SHA and manual gate pending)
- Tracking: [Issue #2](https://github.com/airship10may/profile-terawataru/issues/2)
- Branch: feature/atelier-v1.1.0
- 目的: 初回公開後の実機フィードバック9件を反映し、既存の展示体験・品質・静的構成を維持する。
- v2.0.0（仮）へ分離: M08来訪者カウンター、Cloudflare移行、Workers/D1、CI/CD移行、Repository Private化。方式・サービス選定・旧URL移行は別計画。今回はネットワーク・DB・インフラを追加しない。

## 00 基準の固定
- 初回公開 main SHA: f551e7b6336a705b525138f0720474b335930ec9
- tree: 708896262f4714c2353bdfd16cc1175f24665587
- [main CI](https://github.com/airship10may/profile-terawataru/actions/runs/47534253441) success.
- [初回公開run](https://github.com/airship10may/profile-terawataru/actions/runs/47535279897) success、2026-12-06 00:20 JST頃完了。build/deploy両ジョブ成功、URLは https://airship10may.github.io/profile-terawataru/ 。
- 初回公開runログで単体78、E2E24、視覚27、実原稿91、互換性6の全件合格、dist 17 files / 1,910,446 bytes確認。release-evidence artifact 15938523525、github-pages artifact 15938468811（00時点で未期限切れ）。候補の記録はREVIEW.mdに保存済み。今回はartifactの実バイト再取得までは行わず、公開SHA/runと元の検証記録を基準として固定する。
- 原稿SHA-256 cf286eb7f1315d47b1c680004bb27e8898172aea2039a213ef8652fad05056e4。画像・OGPは変更対象外。
- 本人のiOS Safari実機スクリーンショットでヘッダーからフッターまで収まらない状態、案内の高さ変動を観測。画像は公開repoに再掲載しない。ブラウザ実可視高は画像から概算可能だがCSS viewport実測値は未取得。

## 作業セット・設計/実装影響
| セット | 要件・方針 | 主な変更候補 | QA |
| --- | --- | --- | --- |
| 01 | M04/M05 指定文言のみ修正、M06 関連リンク初期閉・タイトルをクリック可能、M07 note/Xアイコンと「開く」 | public-site.json、exhibit-detail.ts、rich-text.ts、dom.ts、dialogs.css、必要時types/validation | T08/09/10/12/13/14/15 |
| 02 | M01 通常スマホ縦で可視高に収める、M10 モバイルの照明改善。ヘッダー→余白→カード→必要時額縁の順 | room/header/caption/artwork/footer/navigation.css、必要時tokens | T06/07/11/12/13/16 |
| 03 | M02 5ステップ・案内位置/高さ安定、M03 カードとナビへのスポット | welcome.ts/css、controller、room、content/types、public-site.json、validation、fixture、state/focusは必要な差分だけ | T04/05/07/10/11/12/13 |
| 03b | PC左下・アイコン中央、縦スマホ下部112px目標、スマホ専用5文・次へのみ。展示構図不変 | welcome.ts/css、原稿、validation、QA | T04/05/07/11/12/13 |
| 03c | スマホの案内紙面を全面タップで進む方式へ。右下▷、本文余白改善。PC・原稿・展示不変 | welcome.ts/css、QA | T04/05/07/11/12/13 |
| 04 | M09 入口完了後フェード（400〜700ms初期案）。skip/fallback/reduced-motion、単一遷移 | entrance.ts/css、controller、必要時state/layers.css | T02/03/04/11/12/13/16 |
| 06 | 統合・技術査読・実機FB、独立レビューの実施可否を記録 | QA追加、review workflowの保守ブランチ対応、差分レビュー、リリース候補固定 | T01〜18 |
| 07 | 本人の公開承認、main CI、SHA一致、手動Pages公開・疎通・実機 | RELEASE_RUNBOOK継承、更新記録、必要時version統一 | T15/18 |

### 01 受入条件
- 01モーダルの指定見出しを「寺 航 (てら わたる)」へ。03の指定箇所を「過去の自分に誇れるように記録に挑戦しています。」へ。その他本文・リード・画像は維持。
- 既存展示リンク10件（exhibit.links 7件、04のインラインリンク3件）と共通2件のURL集合を維持。関連リンクは初期閉、タイトルそのものにアンカーを付与し、再表示時も閉。既存の04のおすすめ記事は保持し、重複表示を避ける。共通LINKはnote記事系アイコン、X吹き出し系アイコンを名称先頭に表示、操作文言「開く」、↗なし。新規タブ/noopener noreferrer、アクセシブル名、HTTPS制約は維持。
- 原稿の承認ハッシュは対象差分確認後に更新。実URLの外部疎通はDOM出力と区別して記録。

### 02 受入条件
- 390x844等の既存13画面に加え、390x660、375x620、360x640等のブラウザUI表示を想定した低い可視高を検査候補にする（実機のCSS実測値ではない）。iOS Safariの可変ツールバー・safe areaを実機で別途確認。
- モバイル縦の通常文字ではヘッダー/額縁/左右操作/解説板/再案内を原則スクロールなしで視認・操作可能。小型/横向き/拡大で収まらなければ自然な縦スクロール、文字省略・強制clip禁止。44px操作面、通常91条件のリード3行と同幅カード高差1px以内を維持。衝突時は原因を提示し受入条件を合意、黙って緩和しない。
- 額縁・壁素材を再生成しない。モバイルのスポット光の位置/範囲/強度を変更し、PCの構図・光は既存基準に維持。

### 03 受入条件
- 既存4ステップの第3を次の2文に分割、残りは維持し5ステップ化。
  1. 額縁の絵には、それぞれ異なるテーマがあります。展示の解説ボードから、詳しい紹介を読めます。
  2. 左右の矢印で展示を切り替えられます。ご自由にご覧ください。
- 案内内容はmessage/spotlightの構造化データ（caption/navigation/なし）を基本とし、部品に原稿やステップ番号の分岐を埋め込まない。
- 同一画面条件でカード寸法/位置と操作ボタン位置を安定。最長文を基準とする最小寸法を採用し、拡大/低高では必要なスクロールを許容。スポット対象がカードに遮られない配置を実レンダーで調整する（必要なら表示位置をステップ間でなく端末条件で変更）。案内中はinert・focus trap・skipを維持し、スポットは非操作。案内再表示時も現在の展示位置を維持し、既存localStorageキーを変更しない。

### 04 受入条件
- 10歩、左右、不規則な間隔、最後の消失で遷移開始、非ループを維持。消失後のフェード時間を別測定し、通常時の入室完了時間を記録。skipは即時の反応、reduced-motionは不要なアニメーションなし、イベント欠落・連打でも1回だけ遷移。
- フェード中は意図しない背景操作・二重フォーカスを防ぎ、遷移完了時に案内または展示を操作可能。動き軽減の途中切替も検証。

## 検証・ハーネス改修原則
- 旧04c.6と初回公開版を歴史基準として保全。比較条件と許容1px/0.5%を維持できる未変更範囲は維持。意図的に変える状態だけ変更理由・旧新レンダー・対象範囲を記録し、新しい受入基準を事前に明示する。旧テストの一括削除、全体閾値の緩和、fixtureだけ旧挙動にして通すことは禁止。
- test-public.mjs: リード3行/高さ、全展示リンク、折りたたみ数、案内文の検証が影響。tests/e2e/dialogs.spec.ts: 既存リンクUIの期待値。tests/e2e/entrance.spec.ts: 最終消失時の同期hidden期待を遷移開始/完了/一度だけの検証へ変更。3つのvisual parityテストは変更範囲を特定。scripts/review-08.mjs と追加workflowは保守対象・新状態に合わせる。
- 各セットごとに仕様差分→実装→テスト→証跡→結果記録を完了させる。01→02→03→03b→03c→04→06→07の順で進行。01/02/04は論理的には独立だが、今回は単一ブランチで逐次統合し衝突を避ける。
- 06は既存qa:release、追加axe（全案内・関連リンク展開・LINK）、文字拡大、ブラウザ互換性、Lighthouse mobile/desktop各3回中央値90以上、配信物照合。既存のP0/P1未解消を公開不可とする。実機/支援技術/別担当レビューが利用不可の場合はNOT RUN/BLOCKEDで明示。
- 公開環境の変更なし。07までmainへのマージ・公開・承認変数の設定を行わない。リリース番号v1.1.0は今回の製品版呼称。package.jsonの旧0.1.0とlockfileのversion整合は07のリリース準備で検討し、00では変更しない。

## 00 完了条件
- 公開SHA・成功run・配信証跡の参照固定、専用branch、Issue、M01〜M10の対応とM08除外、ファイル/QA影響分析、初回公開記録の更新。アプリの機能変更は01以降。新規ブランチCIは文書コミットに対して起動するが、00は文書の読戻しと変更範囲確認を完了条件とし、CI成功を推定しない。
