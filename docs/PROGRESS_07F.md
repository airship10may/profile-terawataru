# Phase 07f — 統合・CI/CD・引継ぎ
- Status: IN PROGRESS / integration CI pending
- Date: 2026-12-05
- Branch: feature/atelier-implementation

## 実装
- 07eまでの本番原稿・画像・既存の視覚仕様を維持。index.htmlのマウント要素をdivに変更しmainの入れ子を解消（表示はdisplay:contentsのまま）。
- qa:releaseを追加し、既存qa＋本番ビルド・実HTTP42条件＋Chromium/Firefox/WebKitのPC・モバイル代表6条件＋dist棚卸しを統合。
- distは承認済みOGP・展示画像・共通5画像・index.html・所定のJS/CSSに限定し、全ハッシュ・サイズ・実行SHAを記録。CI成功時のみrelease-candidateを保存。
- Pagesはworkflow_dispatchのみ。mainの実行SHA・入力SHA・管理者の承認SHA・現在main一致とenabledが必須。通常CIの権限はcontents:readのみ。検査済みdistをそのままPagesへ渡す。公開変数・Pages設定は変更せず、実行もしない。ゲートの正負単体検査を追加。
- RELEASE_RUNBOOK.mdに更新・公開・復旧・引継ぎ手順を定義。

## 未実施
独立レビュー、axe/WCAGの最終検査、Lighthouse、実機、V2/V3認定、外部リンクの未確認分、Pages設定・公開操作・本番URL疎通はPhase 08/09。CI結果確認前に07f完了とはしない。
