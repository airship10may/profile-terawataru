# Phase 07f — 統合・CI/CD・引継ぎ
- Status: COMPLETE / integrated release candidate verified
- Date: 2026-12-05
- Branch: feature/atelier-implementation

## 実装
- 07eまでの本番原稿・画像・既存の視覚仕様を維持。index.htmlのマウント要素をdivに変更しmainの入れ子を解消（表示はdisplay:contentsのまま）。
- qa:releaseを追加し、既存qa＋本番ビルド・実HTTP42条件＋Chromium/Firefox/WebKitのPC・モバイル代表6条件＋dist棚卸しを統合。
- distは承認済みOGP・展示画像・共通5画像・index.html・所定のJS/CSSに限定し、全ハッシュ・サイズ・実行SHAを記録。CI成功時のみrelease-candidateを保存。
- Pagesはworkflow_dispatchのみ。mainの実行SHA・入力SHA・管理者の承認SHA・現在main一致とenabledが必須。通常CIの権限はcontents:readのみ。検査済みdistをそのままPagesへ渡す。公開変数・Pages設定は変更せず、実行もしない。ゲートの正負単体検査を追加。
- RELEASE_RUNBOOK.mdに更新・公開・復旧・引継ぎ手順を定義。

## 未実施
独立レビュー、axe/WCAGの最終検査、Lighthouse、実機、V2/V3認定、外部リンクの未確認分、Pages設定・公開操作・本番URL疎通はPhase 08/09。

## 統合検証結果
- [CI run 21](https://github.com/airship10may/profile-terawataru/actions/runs/47526208296) 全ステップ成功。検証済み候補commit: 5dfbb701255bb7dddaafd99a0e7aa09ff9c7b90d。
- 共通画像5/5、部品境界13/13、単体78/78、E2E23/23、視覚27/27、隔離本番ビルド、実原稿42/42、3ブラウザ×2画面=6/6、配信物棚卸し合格。単体の増分は公開ゲート13件、配信物検査6件。画像取得遅延、再訪の操作可能状態まで確認。
- 配信物17ファイル、1,909,194 bytes。release-candidate artifact 15935581114、qa-evidence artifact 15935376501。取得した候補ZIPを再検査し17/17ファイルのサイズ・SHA-256が一致。ZIP SHA-256: 72567c6ffe3b049e548b95342839b5138eea34e133ce647985f306ad63f8bccf。
- 先行CI run 20も合格。候補の実装・テストはrun 21で確定。結果記録の追記は文書のみ。
- Pages設定・公開変数の読取りは接続権限で不可。変更・実デプロイ未実施。mainはPhase 06時点の6ef844ca43a444c710df0dae308070c236af3c9bのまま。
- Phase 08の独立レビュー引継ぎ: [REVIEW_HANDOFF_08.md](REVIEW_HANDOFF_08.md)。

## 07f後のリード文・カード修正（完了）
- 詳細: [CAPTION_REFINEMENT.md](CAPTION_REFINEMENT.md)。旧候補5dfbb701255bb7dddaafd99a0e7aa09ff9c7b90dを以下の候補で置換する。
- 現行候補: be6fc9d60c55496340e247add87b0e837ad6ac7e、[CI](https://github.com/airship10may/profile-terawataru/actions/runs/47530186568) 全ステップ成功。単体78/78、E2E24/24、視覚27/27、実原稿91/91（全リード3行、同一画面でカード高差0px）、互換性6/6、配信物17/17ハッシュ照合済み。既存閾値維持。
- release-candidate 15936708624 / qa-evidence 15937640448。17ファイル、1,909,549 bytes。最終承認・独立レビューは現行候補を対象とし、旧候補の証跡は履歴として保持する。
