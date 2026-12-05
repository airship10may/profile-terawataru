# Phase 07e — 本番コンテンツ・OGP
- Status: IN PROGRESS / intake foundation; actual content pending
- Date: 2026-12-05
- Branch: feature/atelier-implementation

## 07e.1
- 記入済み原稿・本番絵画は未確認。既承認のアイコン・OGP以外の本人情報を追加しない。
- 本番専用入口、公開データ型、pending manifest、承認データのハッシュ検査、画像存在/形式/ハッシュ、public配信資材の許可リスト、URL/原稿の構造検査を追加。
- 本番HTMLのメタ情報をビルド時に生成。確定OGP画像は手元とGit blobが一致、1200×630 JPEGを確認。fixtureと本番を分離し、pending時はnpm run buildと直接Vite本番ビルドを拒否。
- 合成データを隔離ディレクトリで使う本番ビルド試験と、受入検査の単体試験を追加。合成承認は本番に反映しない。
- 受入手順をCONTENT_INTAKE.mdに定義。実原稿のMarkdown変換・対照査読、F01–F07、画像最適化/公開承認、実データを用いたビルド・表示検証は07e.2。

## 判定
CI未実行。07eは原稿・絵画・LINK受領まで完了扱いにしない。実機、独立レビュー、性能・アクセシビリティ最終検証、公開SHAとデプロイは後続。公開workflowなし。
