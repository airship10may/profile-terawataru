# Phase 07e — 本番コンテンツ・OGP
- Status: COMPLETE / approved production content QA passed
- Date: 2026-12-05
- Branch: feature/atelier-implementation

## 07e.1
- 記入済み原稿・本番絵画は未確認。既承認のアイコン・OGP以外の本人情報を追加しない。
- 本番専用入口、公開データ型、pending manifest、承認データのハッシュ検査、画像存在/形式/ハッシュ、public配信資材の許可リスト、URL/原稿の構造検査を追加。
- 本番HTMLのメタ情報をビルド時に生成。確定OGP画像は手元とGit blobが一致、1200×630 JPEGを確認。fixtureと本番を分離し、pending時はnpm run buildと直接Vite本番ビルドを拒否。
- 合成データを隔離ディレクトリで使う本番ビルド試験と、受入検査の単体試験を追加。合成承認は本番に反映しない。
- 受入手順をCONTENT_INTAKE.mdに定義。実原稿のMarkdown変換・対照査読、F01–F07、画像最適化/公開承認、実データを用いたビルド・表示検証は07e.2。

## 判定
[CI run 15](https://github.com/airship10may/profile-terawataru/actions/runs/47504811890) 全ステップ成功。検証済みcommit a9875008eb4a8c38ef6ec24e075050ceaf8f0d02。型検査、素材5/5、部品境界13/13、単体56/56（うち受入・メタ情報21）、HTTP E2E23/23、視覚27/27（既存33比較状態・最大寸法差0px、画像差分率最大0.243%）、隔離した本番ビルドとHTTPブラウザ主要操作、npm/direct Vite本番ビルドのpending拒否が成功。証跡artifact 15926019267。Run 14ではVitestがVite本番設定を読んでpending拒否に該当したため失敗。単体テスト設定を独立させ、拒否条件を維持して再検証。隔離試験では一時ディレクトリに合成データとOGPをコピーし、fixtureソースを含めず本番ビルドが成立することと配信物にfixtureがないことを確認。実データを含む完全なリポジトリの公開用ビルド・配信物検査は07e.2で行う。07e.2で原稿・絵画・LINKを受領し本番反映済み。実機、独立レビュー、性能・アクセシビリティ最終検証、公開SHAとデプロイは後続。公開workflowなし。

## 07e.2
[CONTENT_REVIEW_07E2.md](CONTENT_REVIEW_07E2.md)を参照。CI run 17で実原稿の本番ビルド・実HTTPの42/42展示条件・従来の回帰検査が合格。07e完了。外部リンクの現時点の全件疎通、07f以降の品質ゲート、デプロイは未完了。
