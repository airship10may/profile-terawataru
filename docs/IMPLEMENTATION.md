# Atelier — 実装計画
- Phase: 06
- Version: 1.0
- Status: Approved / implementation underway
- Date: 2026-12-05
- Inputs: [REQUIREMENTS](REQUIREMENTS.md), [UX_DESIGN](UX_DESIGN.md), [DESIGN v1.0](DESIGN.md), [ARCHITECTURE v1.0](ARCHITECTURE.md), [COMPONENTS v1.0](COMPONENTS.md)
- Baseline: [04c.6](../prototypes/atelier-04c6.html), blob a5b21b4bff3f110016295de6e5852dea30a98a98
- Acceptance: [QA.md](QA.md)

## 1. 原則
確定したUI・操作の保護を優先し、モックをVite + Vanilla TypeScriptへ分割移植する。既存の意匠・素材を再生成・再設計しない。設計書の表現が旧版と競合する場合、確定済みDESIGN v1.0を具体UI仕様として優先し、要件の変更が必要なら明示的にレビューする。
コンポーネント間は型付き入力とイベントで連携し、状態はcontroller、永続化はstorageに分離する。共通責務のみ再利用し、循環依存・グローバルなDOM参照・イベントの重複登録を避ける。主要処理ブロックは日本語の概要と設計意図をコメントする。将来の訪問者カウンター・案内用紹介画面は対象外。将来追加用の未使用APIやDB、汎用イベントバスも導入しない。

## 2. バッチ計画
| ID | 作業 | 成果物 | バッチ完了条件 |
| --- | --- | --- | --- |
| 07a | 基盤・ハーネスの骨格、モックの監査 | package/lockfile, TypeScript/Vite設定, tests, fixture, CI検査骨格 | npm ci、型検査、fixtureビルド、単体/E2Eスモークを通常HTTP環境で実行。04c.6基準の状態別レンダーを保存し試験条件を固定。 |
| 07b | 素材分離・CSS・共通表示部品 | src/assets, styles, Header, FramedArtwork, Caption等 | 同一fixtureで04c.6とPC/モバイルの外観比較。画像のロード、寸法、配置、色、影、押下反応を確認。 |
| 07c | 状態・入室・案内 | state/controller/storage, Entrance/Welcome | 直進10歩、タイマー解放、初回/再訪/保存不可、スキップ、reduced-motion、背景非活性を検証。 |
| 07d | 展示・ナビ・詳細・LINK | ExhibitNavigation, Dialog, typed content renderer等 | 1件/複数件、先頭末尾、モーダル・折りたたみ・長文・操作復帰・画像失敗を確認。全6条件と境界幅の回帰。 |
| 07e | 承認済み原稿・画像・外部リンク・OGP | src/content, exhibit assets, HTML meta, content manifest | 提出物の対応と公開可否、F01〜F07、リンク・代替テキスト・画像クレジットを確認。静的OGPと絶対URLを検査。未承認値を排除。 |
| 07f | 統合、CI/CD、引継ぎ | workflow, reports, integration build, README/runbook | QA自動項目合格、差分レビュー、既知課題・未実施の明記。リリース候補のcommit SHAを固定しPhase 08へ渡す。 |

07a〜07dは原稿受領前に進められる。fixtureは架空の検証用データのみ（個人情報なし）。07eは本人の提出内容が揃い承認されるまでBLOCKEDとし、空のまま公開しない。07fの統合リリース候補は07e完了が条件。CI検査骨格は07aから導入するが、公開workflowは初回公開まで手動ゲートで無効化する。

## 3. ハーネス実装規約
- Nodeの対応LTSとVite/TypeScript/Vitest/Playwrightの互換性を07aで公式資料に照らして決定し、Node版・依存・ブラウザ版を記録、lockfile固定。新規ライブラリは実益に限定。
- npm scriptsの契約案: typecheck, check:content, check:architecture, test:unit, test:e2e, test:visual, build, preview, qa, check:release。名前は実装時に調整可。qaは型・データ・依存方向・単体・ビルド・E2Eを失敗時非0で集約。実ブラウザはビルド済みdistをプロジェクトのbaseパスでHTTP配信して検証する。開発サーバーやabout:blankだけで公開適合と判定しない。
- 04c.6のfixtureを基準とし、比較用メニューを除いた本番相当の画面を比較する。フォント、viewport、DPR、ブラウザ、状態、アニメーション時点を揃える。差分がある場合は原因・許容理由・承認を記録する。自動スナップショットの一括更新で差分を隠さない。
- fixtureと本番コンテンツの入口を明示分離。テスト用フラグ・案内強制表示・ダミー・比較メニュー・テスト資材は公開成果物へ含めない。公開ビルドは承認済みデータ欠落時に失敗する。開発用ビルドは別の明示コマンドで許容する。
- 画像素材は04c.6の採用済み画像を抽出して独立ファイル化。OGPは登録済みpublic/assets/ogp.jpgを変更しない。画像のハッシュ・元・加工・表示位置を記録する。未承認の原稿・参考画像・非公開ソースを公開Repositoryへ転記しない。
- バッチごとに対象範囲・変更ファイル・テスト結果・証跡・未検証事項を記録。失敗を修正し再実行してから次へ進む。合格済みの基準・検証を弱めて通さない。

## 4. Git運用とレビュー分担
既存mainの設計正本を保護し、Phase 07の実装はfeature branchで実施、意味のあるバッチ単位でコミットする。PRで設計との対応・検査結果を確認。独立レビュー役はPhase 08で実装役と別のセッション/担当が担当し、実装役の自己評価だけで代替しない。別担当を確保できない場合は未実施と記録する。小規模な変更では局所検証＋関連回帰を行い、過度な手続きは持ち込まない。実装コードは未作成のため現時点ではbranch/PRも未作成。

## 5. CI/CDと公開ゲート
- CI: PR・mainへのpushで npm ci → 型・データ・依存方向検査 → Vitest → ビルド → Playwright → 必要な視覚差分・アクセシビリティ・性能レポート。初期fixture期間のCIは開発用として明示。テストとビルドの失敗時は後続を止める。レポートは成功/失敗ともartifactに保管。最小権限（CI contents: read）。
- CD: Phase 09で本人が公開を許可した後のみ、mainの承認済みcommitを対象とする手動workflow_dispatch。release jobは同一commitの全検査・公開データ検証・レビュー済みSHAの一致を必須とし、検査したdistを再ビルドせずPages artifactとして使用。Pages jobにpages:write/id-token:write、github-pages環境を付与し、並行公開を抑止。PRからのデプロイは禁止。初期公開後に自動公開へ変更する場合は別途合意。
- public/に置くのは公開資産のみ。distを検査しprototypes/docs/tests/fixture、秘密情報、未承認URL等を排除する。main以外のbranchもPublic Repository上では閲覧可能である点に注意。
- PagesのSource=GitHub Actionsの初期設定は本人による操作を想定。実際のPages設定・公開URLは未確認。Phase 09にHTTPS、baseパス、静的メタ情報、OGP画像HTTP応答、実際のリンクを確認する。想定URLは https://airship10may.github.io/profile-terawataru/ 。公開前レビュー記録、承認済みcommit、実デプロイ結果を紐付ける。
- 公開後の不具合は直前の合格済みcommit/artifactを再デプロイし、原因修正後に再検証する。初回公開で戻す版がない場合は公開停止の判断を本人に依頼する。運用手順は07fで実行可能な形に具体化。

## 6. 完了判定
Phase 06は計画とQA設計の合意をもって完了。Phase 07のコード・ハーネス実装・実行・CI設定・デプロイは本書作成時点で未実施。Phase 08独立レビュー、Phase 09公開確認を別ゲートとして残す。

## 承認・変更記録
本人から07a着手の承認を得た。入口の変更はDESIGN.md v1.1を優先し07cで実装・検証する。07aの実績・未実施は [PROGRESS_07A.md](PROGRESS_07A.md) に記録。
